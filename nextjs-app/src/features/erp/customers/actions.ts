'use server';

import { createServerApiClient } from '@/shared/api/client';
import { requireActionVendorAccess } from '@/shared/auth/action-guards';
import { extractErrorMessage } from '@/shared/http/errors';
import { err, ok, type ActionResult } from '@/shared/http/result';
import {
  normalizeCustomerOrder,
  unwrapPaginated,
} from '@/features/erp/normalize';
import type { CustomerOrderSummary } from '@/features/erp/customers/types';

export async function fetchCustomerOrdersAction(params: {
  readonly vendorId: string;
  readonly userId: string;
}): Promise<ActionResult<readonly CustomerOrderSummary[]>> {
  const access = await requireActionVendorAccess(
    params.vendorId,
    'customers:read'
  );
  if (!access.ok) return access;

  try {
    const client = await createServerApiClient({ vendorId: params.vendorId });
    const { data, error, response } = await client.GET(
      '/v1/vendors/{vendorId}/customers/{userId}/orders',
      {
        params: { path: { vendorId: params.vendorId, userId: params.userId } },
      }
    );

    if (!response.ok || error) {
      return err(
        extractErrorMessage(error, 'Unable to load customer orders.'),
        { status: response.status }
      );
    }

    const paged = unwrapPaginated<unknown>(data, 1, 50);
    return ok(paged.items.map(normalizeCustomerOrder));
  } catch {
    return err('Unable to load customer orders.');
  }
}
