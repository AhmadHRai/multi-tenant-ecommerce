import 'server-only';

import { createServerApiClient } from '@/shared/api/client';
import { emptyPaginated, unwrapPaginated } from '@/features/erp/normalize';
import type { PaginatedResponse } from '@/features/erp/types';
import type { VendorCustomerSummary } from '@/features/erp/customers/types';

export async function fetchVendorCustomers(
  vendorId: string,
  params?: { readonly search?: string; readonly page?: number; readonly limit?: number }
): Promise<PaginatedResponse<VendorCustomerSummary>> {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET('/v1/vendors/{vendorId}/customers', {
      params: {
        path: { vendorId },
        query: {
          search: params?.search || undefined,
          page,
          limit,
        },
      },
    });
    if (!response.ok || !data) {
      return emptyPaginated<VendorCustomerSummary>(page, limit);
    }
    return unwrapPaginated<VendorCustomerSummary>(data, page, limit);
  } catch {
    return emptyPaginated<VendorCustomerSummary>(page, limit);
  }
}
