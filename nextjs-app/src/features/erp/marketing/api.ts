import 'server-only';

import { createServerApiClient } from '@/shared/api/client';
import { unwrapPaginatedList } from '@/shared/http/paged';
import type { VendorCoupon, VendorReview } from '@/features/erp/marketing/types';

export async function fetchVendorCoupons(
  vendorId: string
): Promise<readonly VendorCoupon[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/coupons',
      {
        params: { path: { vendorId }, query: { limit: 100 } },
      }
    );
    if (!response.ok || !data) return [];
    return unwrapPaginatedList<VendorCoupon>(data);
  } catch {
    return [];
  }
}

export async function fetchVendorReviews(
  vendorId: string
): Promise<readonly VendorReview[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/reviews',
      {
        params: { path: { vendorId }, query: { limit: 100 } },
      }
    );
    if (!response.ok || !data) return [];
    return unwrapPaginatedList<VendorReview>(data);
  } catch {
    return [];
  }
}
