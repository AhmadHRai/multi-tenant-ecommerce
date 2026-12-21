'use server';

import { revalidatePath } from 'next/cache';

import { createServerApiClient } from '@/shared/api/client';
import { requireActionVendorAccess } from '@/shared/auth/action-guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';

export async function createCouponAction(params: {
  readonly vendorId: string;
  readonly code: string;
  readonly type: 'percentage' | 'fixed';
  readonly value: number;
  readonly minSubtotal?: number;
  readonly startsAt?: string;
  readonly expiresAt?: string;
  readonly maxUses?: number;
  readonly isActive?: boolean;
}): Promise<ActionResult<{ readonly code: string }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'coupons:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.POST('/v1/vendors/{vendorId}/coupons', {
      params: { path: { vendorId: params.vendorId } },
      body: {
        code: params.code.trim().toUpperCase(),
        type: params.type,
        value: params.value,
        minSubtotal: params.minSubtotal,
        startsAt: params.startsAt || undefined,
        expiresAt: params.expiresAt || undefined,
        maxUses: params.maxUses,
        isActive: params.isActive ?? true,
      },
    });

    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to create coupon.'), {
        status: response.status,
      });
    }

    revalidatePath('/dashboard/coupons');
    return ok({ code: params.code.trim().toUpperCase() });
  } catch {
    return err('Unable to create coupon.');
  }
}

export async function updateCouponAction(params: {
  readonly vendorId: string;
  readonly couponId: string;
  readonly code?: string;
  readonly type?: 'percentage' | 'fixed';
  readonly value?: number;
  readonly minSubtotal?: number;
  readonly startsAt?: string;
  readonly expiresAt?: string;
  readonly maxUses?: number;
  readonly isActive?: boolean;
}): Promise<ActionResult<{ readonly couponId: string }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'coupons:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.PUT(
      '/v1/vendors/{vendorId}/coupons/{id}',
      {
        params: { path: { vendorId: params.vendorId, id: params.couponId } },
        body: {
          code: params.code?.trim().toUpperCase(),
          type: params.type,
          value: params.value,
          minSubtotal: params.minSubtotal,
          startsAt: params.startsAt || undefined,
          expiresAt: params.expiresAt || undefined,
          maxUses: params.maxUses,
          isActive: params.isActive,
        },
      }
    );

    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to update coupon.'), {
        status: response.status,
      });
    }

    revalidatePath('/dashboard/coupons');
    return ok({ couponId: params.couponId });
  } catch {
    return err('Unable to update coupon.');
  }
}

export async function deleteCouponAction(params: {
  readonly vendorId: string;
  readonly couponId: string;
}): Promise<ActionResult<{ readonly couponId: string }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'coupons:write'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.DELETE(
      '/v1/vendors/{vendorId}/coupons/{id}',
      {
        params: { path: { vendorId: params.vendorId, id: params.couponId } },
      }
    );

    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to delete coupon.'), {
        status: response.status,
      });
    }

    revalidatePath('/dashboard/coupons');
    return ok({ couponId: params.couponId });
  } catch {
    return err('Unable to delete coupon.');
  }
}

export async function moderateVendorReviewAction(params: {
  readonly vendorId: string;
  readonly reviewId: string;
  readonly status: 'published' | 'flagged';
}): Promise<ActionResult<{ readonly reviewId: string }>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'reviews:moderate'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { error, response } = await client.PATCH(
      '/v1/vendors/{vendorId}/reviews/{id}/status',
      {
        params: { path: { vendorId: params.vendorId, id: params.reviewId } },
        body: { status: params.status },
      }
    );

    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to update review status.'), {
        status: response.status,
      });
    }

    revalidatePath('/dashboard/reviews');
    return ok({ reviewId: params.reviewId });
  } catch {
    return err('Unable to update review status.');
  }
}
