'use server';

import { revalidatePath } from 'next/cache';

import {
  idSchema,
  reasonSchema,
  revalidateStorefrontAndDashboard,
} from '@/features/admin/action-helpers';
import {
  adminAssignableProductStatusSchema,
  type AdminAssignableProductStatus,
} from '@/features/admin/types';
import { createServerApiClient } from '@/shared/api/client';
import { requirePlatformRole } from '@/shared/auth/guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

export async function updateAdminProductStatusAction(
  productId: string,
  status: AdminAssignableProductStatus,
  reason?: string
): Promise<ActionResult<{ id: string; status: AdminAssignableProductStatus }>> {
  await requirePlatformRole(['platform_admin', 'platform_ops']);
  const parsedId = idSchema.safeParse(productId);
  const parsedStatus = adminAssignableProductStatusSchema.safeParse(status);
  const parsedReason = reasonSchema.safeParse(reason);
  if (!parsedId.success || !parsedStatus.success || !parsedReason.success) {
    return err('Invalid product moderation request');
  }
  if (parsedStatus.data === 'suspended' && !parsedReason.data) {
    return err('A moderation reason is required when suspending a product');
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.PATCH('/v1/admin/products/{id}/status', {
      params: { path: { id: parsedId.data } },
      body: {
        status: parsedStatus.data,
        reason: parsedReason.data || undefined,
      },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to update product status'));
    }

    revalidatePath('/admin');
    revalidatePath('/admin/products');
    revalidatePath(`/product/${parsedId.data}`);
    revalidateStorefrontAndDashboard();
    return ok({ id: parsedId.data, status: parsedStatus.data });
  } catch {
    return err('Unable to update product status. Please try again.');
  }
}

export async function deleteAdminProductAction(
  productId: string
): Promise<ActionResult<{ id: string }>> {
  await requirePlatformRole(['platform_admin']);
  const parsedId = idSchema.safeParse(productId);
  if (!parsedId.success) return err('Invalid product ID');

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.DELETE('/v1/admin/products/{id}', {
      params: { path: { id: parsedId.data } },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to delete product'));
    }

    revalidatePath('/admin');
    revalidatePath('/admin/products');
    revalidatePath(`/product/${parsedId.data}`);
    revalidateStorefrontAndDashboard();
    return ok({ id: parsedId.data });
  } catch {
    return err('Unable to delete product. Please try again.');
  }
}
