'use server';

import { revalidatePath } from 'next/cache';

import { createServerApiClient } from '@/shared/api/client';
import { requireActionAuth } from '@/shared/auth/action-guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { unwrapPaginatedList } from '@/shared/http/paged';
import { err, ok, type ActionResult } from '@/shared/http/result';
import type {
  AddressItem,
  CheckoutOrderSummary,
  CreateAddressInput,
  PlaceOrderResponse,
} from '@/features/checkout/types';

export async function fetchAddressesAction(): Promise<
  ActionResult<readonly AddressItem[]>
> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  try {
    const client = await createServerApiClient({ timeoutMs: 15_000 });
    const { data, error, response } = await client.GET('/v1/addresses', {
      params: { query: { limit: 100 } },
    });
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to load saved addresses.'), {
        status: response.status,
      });
    }
    return ok(unwrapPaginatedList<AddressItem>(data));
  } catch {
    return err('Unable to connect to address service.');
  }
}

export async function createAddressAction(
  input: CreateAddressInput
): Promise<ActionResult<AddressItem>> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  try {
    const client = await createServerApiClient({ timeoutMs: 15_000 });
    const { data, error, response } = await client.POST('/v1/addresses', {
      body: {
        label: input.label,
        fullName: input.fullName,
        phone: input.phone,
        line1: input.line1,
        line2: input.line2 || undefined,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        country: input.country,
        isDefault: input.isDefault ?? false,
      },
    });
    if (!response.ok || error || !data) {
      return err(extractErrorMessage(error, 'Could not save address.'), {
        status: response.status,
      });
    }
    revalidatePath('/account/addresses');
    revalidatePath('/checkout');
    return ok(data as unknown as AddressItem);
  } catch {
    return err('Unable to save address. Please try again.');
  }
}

export async function placeOrderAction(params: {
  readonly addressId: string;
  readonly couponCodes?: readonly string[];
  readonly idempotencyKey: string;
  readonly paymentMethod?: 'cod' | 'mock';
}): Promise<ActionResult<PlaceOrderResponse>> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  if (!params.addressId) {
    return err('Please select a shipping address.');
  }
  if (!params.idempotencyKey) {
    return err('Missing idempotency key.');
  }

  try {
    const client = await createServerApiClient({ timeoutMs: 15_000 });
    const { data, error, response } = await client.POST('/v1/checkout', {
      params: {
        header: {
          'Idempotency-Key': params.idempotencyKey,
        },
      },
      body: {
        addressId: params.addressId,
        couponCodes:
          params.couponCodes && params.couponCodes.length > 0
            ? [...params.couponCodes]
            : undefined,
        paymentMethod: params.paymentMethod ?? 'cod',
      },
    });

    if (!response.ok || error || !data) {
      return err(
        extractErrorMessage(
          error,
          'Checkout could not be completed. Please review your cart.'
        ),
        { status: response.status }
      );
    }

    revalidatePath('/account/orders');
    revalidatePath('/cart');
    return ok(data as unknown as PlaceOrderResponse);
  } catch {
    return err('Unable to complete checkout. Please try again.');
  }
}

export async function fetchSessionOrdersAction(
  sessionId: string
): Promise<ActionResult<readonly CheckoutOrderSummary[]>> {
  const auth = await requireActionAuth();
  if (!auth.ok) return auth;

  try {
    const client = await createServerApiClient({ timeoutMs: 15_000 });
    const { data, error, response } = await client.GET('/v1/orders', {
      params: {
        query: {
          checkoutSessionId: sessionId,
          limit: 100,
        },
      },
    });
    if (!response.ok || error) {
      return err(extractErrorMessage(error, 'Unable to load order details.'), {
        status: response.status,
      });
    }
    const allOrders = unwrapPaginatedList<CheckoutOrderSummary>(data);
    return ok(allOrders.filter((order) => order.checkoutSessionId === sessionId));
  } catch {
    return err('Unable to load order details.');
  }
}
