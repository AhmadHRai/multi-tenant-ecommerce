'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import {
  idSchema,
  reasonSchema,
  revalidateStorefrontAndDashboard,
  slugSchema,
} from '@/features/admin/action-helpers';
import {
  assignableVendorStatusSchema,
  type AssignableVendorStatus,
} from '@/features/admin/types';
import { createServerApiClient } from '@/shared/api/client';
import { requirePlatformRole } from '@/shared/auth/guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

const createVendorSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Store name must be at least 2 characters')
    .max(120),
  slug: slugSchema,
  description: z.string().trim().max(1000).optional(),
  autoApprove: z.boolean().optional(),
});

export async function updateVendorStatusAction(
  vendorId: string,
  status: AssignableVendorStatus,
  reason?: string
): Promise<ActionResult<{ id: string; status: AssignableVendorStatus }>> {
  await requirePlatformRole(['platform_admin', 'platform_ops']);
  const parsedId = idSchema.safeParse(vendorId);
  const parsedStatus = assignableVendorStatusSchema.safeParse(status);
  const parsedReason = reasonSchema.safeParse(reason);
  if (!parsedId.success || !parsedStatus.success || !parsedReason.success) {
    return err('Invalid vendor status request');
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.PATCH('/v1/vendors/{vendorId}/status', {
      params: { path: { vendorId: parsedId.data } },
      body: {
        status: parsedStatus.data,
        reason: parsedReason.data || undefined,
      },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to update vendor status'));
    }

    revalidatePath('/admin');
    revalidatePath('/admin/vendors');
    revalidatePath('/admin/products');
    revalidateStorefrontAndDashboard();
    return ok({ id: parsedId.data, status: parsedStatus.data });
  } catch {
    return err('Unable to update vendor status. Please try again.');
  }
}

export async function deleteVendorAction(
  vendorId: string
): Promise<ActionResult<{ id: string }>> {
  await requirePlatformRole(['platform_admin']);
  const parsedId = idSchema.safeParse(vendorId);
  if (!parsedId.success) return err('Invalid vendor ID');

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.DELETE('/v1/vendors/admin/{vendorId}', {
      params: { path: { vendorId: parsedId.data } },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to delete vendor'));
    }

    revalidatePath('/admin');
    revalidatePath('/admin/vendors');
    revalidatePath('/admin/products');
    revalidateStorefrontAndDashboard();
    return ok({ id: parsedId.data });
  } catch {
    return err('Unable to delete vendor. Please try again.');
  }
}

export async function createVendorManuallyAction(input: {
  name: string;
  slug: string;
  description?: string;
  autoApprove?: boolean;
}): Promise<ActionResult<{ id: string }>> {
  await requirePlatformRole(['platform_admin', 'platform_ops']);
  const parsed = createVendorSchema.safeParse(input);
  if (!parsed.success) {
    return err(parsed.error.issues[0]?.message ?? 'Invalid vendor details');
  }

  try {
    const api = await createServerApiClient();
    const { data, error, response } = await api.POST('/v1/vendors/apply', {
      body: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description || undefined,
      },
    });

    if (!response.ok || !data) {
      return err(extractErrorMessage(error, 'Failed to create vendor'));
    }

    const created = z.object({ id: z.string() }).safeParse(data);
    if (!created.success) {
      return err('Unexpected response when creating vendor');
    }

    if (parsed.data.autoApprove) {
      const approveRes = await api.PATCH('/v1/vendors/{vendorId}/status', {
        params: { path: { vendorId: created.data.id } },
        body: { status: 'active' },
      });
      if (!approveRes.response.ok) {
        revalidatePath('/admin');
        revalidatePath('/admin/vendors');
        return err(
          extractErrorMessage(
            approveRes.error,
            'Vendor created as pending, but auto-approval failed'
          )
        );
      }
    }

    revalidatePath('/admin');
    revalidatePath('/admin/vendors');
    return ok({ id: created.data.id });
  } catch {
    return err('Unable to create vendor. Please try again.');
  }
}
