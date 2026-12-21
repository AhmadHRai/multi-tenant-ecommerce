'use server';

import { cookies } from 'next/headers';
import { createServerApiClient, type ServerApiClient } from '@/shared/api/client';
import {
  ACCESS_TOKEN_COOKIE,
  GUEST_ID_COOKIE,
} from '@/shared/auth/cookie-names';
import { setGuestIdCookie } from '@/shared/auth/cookies';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';
import type { CartData } from '@/features/cart/types';
import type { AppliedCoupon } from '@/features/cart/utils';
import { toDecimalNumber } from '@/shared/lib/format';

/**
 * Ensures the caller has either an `access_token` or a persisted `guest_id`
 * cookie before calling cart endpoints so first-interaction guest mutations
 * never fail with 400 "Session identification is required".
 */
async function createCartApiClient(): Promise<ServerApiClient> {
  const cookieStore = await cookies();
  const hasAccessToken = Boolean(cookieStore.get(ACCESS_TOKEN_COOKIE)?.value);
  const existingGuestId = cookieStore.get(GUEST_ID_COOKIE)?.value;

  if (!hasAccessToken && !existingGuestId) {
    const generatedGuestId = crypto.randomUUID();
    await setGuestIdCookie(generatedGuestId);
    return createServerApiClient({ guestId: generatedGuestId });
  }

  return createServerApiClient();
}

export async function refreshCartAction(): Promise<ActionResult<CartData | null>> {
  try {
    const client = await createCartApiClient();
    const { data, error, response } = await client.GET('/v1/cart');
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to load your cart.'), {
        status: response.status,
      });
    }
    return ok((data as unknown as CartData) ?? null);
  } catch {
    return err('Unable to connect to cart service.');
  }
}

export async function addToCartAction(
  productVariantId: string,
  quantity = 1
): Promise<ActionResult<CartData>> {
  if (!productVariantId) {
    return err('Please select a product option before adding to cart.');
  }
  const safeQty = Math.max(1, Math.floor(quantity));

  try {
    const client = await createCartApiClient();
    const { data, error, response } = await client.POST('/v1/cart/items', {
      body: {
        productVariantId,
        quantity: safeQty,
      },
    });
    if (!response.ok || error || !data) {
      return err(
        extractErrorMessage(error, 'Could not add item to cart. Stock may be limited.'),
        { status: response.status }
      );
    }
    return ok(data as unknown as CartData);
  } catch {
    return err('Unable to add item to cart. Please try again.');
  }
}

export async function updateCartItemAction(
  itemId: string,
  quantity: number
): Promise<ActionResult<CartData>> {
  const safeQty = Math.max(0, Math.floor(quantity));

  try {
    const client = await createCartApiClient();
    if (safeQty === 0) {
      const { data, error, response } = await client.DELETE('/v1/cart/items/{id}', {
        params: { path: { id: itemId } },
      });
      if (!response.ok || error || !data) {
        return err(extractErrorMessage(error, 'Could not remove item from cart.'), {
          status: response.status,
        });
      }
      return ok(data as unknown as CartData);
    }

    const { data, error, response } = await client.PATCH('/v1/cart/items/{id}', {
      params: { path: { id: itemId } },
      body: { quantity: safeQty },
    });
    if (!response.ok || error || !data) {
      return err(
        extractErrorMessage(error, 'Requested quantity exceeds available stock.'),
        { status: response.status }
      );
    }
    return ok(data as unknown as CartData);
  } catch {
    return err('Unable to update cart quantity.');
  }
}

export async function removeCartItemAction(
  itemId: string
): Promise<ActionResult<CartData>> {
  try {
    const client = await createCartApiClient();
    const { data, error, response } = await client.DELETE('/v1/cart/items/{id}', {
      params: { path: { id: itemId } },
    });
    if (!response.ok || error || !data) {
      return err(extractErrorMessage(error, 'Could not remove item from cart.'), {
        status: response.status,
      });
    }
    return ok(data as unknown as CartData);
  } catch {
    return err('Unable to remove item from cart.');
  }
}

interface RawCouponValidationResponse {
  readonly id?: string;
  readonly vendorId?: string;
  readonly code?: string;
  readonly type?: 'percentage' | 'fixed';
  readonly value?: string | number;
  readonly discountAmount?: string | number;
  readonly coupon?: {
    readonly id: string;
    readonly vendorId: string;
    readonly code: string;
    readonly type: 'percentage' | 'fixed';
    readonly value: string | number;
  };
}

export async function applyCouponAction(
  vendorId: string,
  code: string,
  subtotal: number
): Promise<ActionResult<AppliedCoupon>> {
  const trimmedCode = code.trim();
  if (!trimmedCode) {
    return err('Please enter a coupon code.');
  }

  try {
    const client = await createCartApiClient();
    const { data, error, response } = await client.POST('/v1/coupons/apply/{vendorId}', {
      params: {
        path: { vendorId },
      },
      body: { code: trimmedCode },
    });

    if (!response.ok || error || !data) {
      return err(
        extractErrorMessage(error, 'Invalid or inapplicable coupon code.'),
        { status: response.status }
      );
    }

    const raw = data as unknown as RawCouponValidationResponse;
    const couponSource = raw.coupon ?? raw;
    const value = toDecimalNumber(couponSource.value ?? 0);
    const type = couponSource.type === 'fixed' ? 'fixed' : 'percentage';
    const discountAmount =
      raw.discountAmount !== undefined
        ? toDecimalNumber(raw.discountAmount)
        : type === 'percentage'
          ? Math.min(subtotal, Math.round(((subtotal * value) / 100) * 100) / 100)
          : Math.min(subtotal, value);

    return ok({
      id: couponSource.id ?? `${vendorId}-${trimmedCode}`,
      vendorId: couponSource.vendorId ?? vendorId,
      code: couponSource.code ?? trimmedCode.toUpperCase(),
      type,
      value,
      discountAmount,
    });
  } catch {
    return err('Unable to validate coupon right now.');
  }
}
