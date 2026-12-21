'use server';

import { revalidatePath } from 'next/cache';

import { idSchema, reasonSchema } from '@/features/admin/action-helpers';
import {
  reviewStatusSchema,
  type AdminReviewStatus,
} from '@/features/admin/types';
import { createServerApiClient } from '@/shared/api/client';
import { requirePlatformRole } from '@/shared/auth/guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

export async function updateAdminReviewStatusAction(
  id: string,
  status: AdminReviewStatus,
  reason?: string
): Promise<ActionResult<{ id: string; status: AdminReviewStatus }>> {
  await requirePlatformRole(['platform_admin', 'platform_support']);
  const parsedId = idSchema.safeParse(id);
  const parsedStatus = reviewStatusSchema.safeParse(status);
  const parsedReason = reasonSchema.safeParse(reason);
  if (!parsedId.success || !parsedStatus.success || !parsedReason.success) {
    return err('Invalid review status update');
  }

  try {
    const api = await createServerApiClient();
    const { error, response } = await api.PATCH('/v1/admin/reviews/{id}/status', {
      params: { path: { id: parsedId.data } },
      body: {
        status: parsedStatus.data,
        reason: parsedReason.data || undefined,
      },
    });

    if (!response.ok) {
      return err(extractErrorMessage(error, 'Failed to update review status'));
    }

    revalidatePath('/admin');
    revalidatePath('/admin/reviews');
    revalidatePath('/dashboard/reviews');
    revalidatePath('/product/[id]', 'page');
    revalidatePath('/[vendorSlug]', 'layout');
    return ok({ id: parsedId.data, status: parsedStatus.data });
  } catch {
    return err('Unable to update review status. Please try again.');
  }
}
