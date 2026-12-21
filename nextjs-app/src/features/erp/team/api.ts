import 'server-only';

import { createServerApiClient } from '@/shared/api/client';
import {
  unwrapPaginatedEnvelope,
  unwrapPaginatedList,
} from '@/shared/http/paged';
import type {
  VendorMemberItem,
  VendorRoleItem,
} from '@/features/erp/team/types';

export async function fetchVendorMembers(
  vendorId: string
): Promise<readonly VendorMemberItem[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/members',
      {
        params: { path: { vendorId }, query: { limit: 100 } },
      }
    );
    if (!response.ok || !data) return [];
    return unwrapPaginatedList<VendorMemberItem>(data);
  } catch {
    return [];
  }
}

export async function fetchVendorRoles(
  vendorId: string
): Promise<readonly VendorRoleItem[]> {
  try {
    const client = await createServerApiClient();
    const { data, response } = await client.GET(
      '/v1/vendors/{vendorId}/roles',
      {
        params: { path: { vendorId }, query: { limit: 100 } },
      }
    );
    if (!response.ok || !data) return [];
    return unwrapPaginatedEnvelope<VendorRoleItem>(data).data;
  } catch {
    return [];
  }
}
