'use server';

import { revalidatePath } from 'next/cache';

import { createServerApiClient } from '@/shared/api/client';
import { requireActionVendorAccess } from '@/shared/auth/action-guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

export async function updateVendorSettingsAction(params: {
  readonly vendorId: string;
  readonly name: string;
  readonly description?: string | null;
  readonly logoUrl?: string | null;
  readonly bannerUrl?: string | null;
  readonly flatShippingFee?: number;
}): Promise<ActionResult<{ readonly saved: true }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'settings:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.PATCH('/v1/vendors/{vendorId}', {
      params: { path: { vendorId: params.vendorId } },
      body: {
        name: params.name.trim(),
        ...(params.description !== undefined
          ? { description: params.description?.trim() || null }
          : {}),
        ...(params.logoUrl !== undefined
          ? { logoUrl: params.logoUrl?.trim() || null }
          : {}),
        ...(params.bannerUrl !== undefined
          ? { bannerUrl: params.bannerUrl?.trim() || null }
          : {}),
        flatShippingFee: params.flatShippingFee,
      },
    });
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to update store settings.'), {
        status: response.status,
      });
    }
    revalidatePath('/dashboard/settings');
    revalidatePath('/dashboard/storefront');
    revalidatePath('/dashboard', 'layout');
    revalidatePath('/');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ saved: true });
  } catch {
    return err('Unable to update store settings.');
  }
}
