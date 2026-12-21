import 'server-only';

import { cache } from 'react';
import { cookies } from 'next/headers';

import { createServerApiClient } from '@/shared/api/client';
import { ACTIVE_VENDOR_COOKIE } from '@/shared/auth/cookie-names';
import { resolveActiveVendorMembership } from '@/features/erp/permissions';
import type { VendorMembership } from '@/features/erp/types';

export interface ErpVendorContext {
  readonly memberships: readonly VendorMembership[];
  readonly activeMemberships: readonly VendorMembership[];
  readonly activeMembership: VendorMembership | null;
  readonly pendingMemberships: readonly VendorMembership[];
  readonly suspendedMemberships: readonly VendorMembership[];
  readonly permissions: readonly string[];
}

export const getErpVendorContext = cache(async (): Promise<ErpVendorContext> => {
  try {
    const [client, cookieStore] = await Promise.all([
      createServerApiClient(),
      cookies(),
    ]);
    const cookieVendorId = cookieStore.get(ACTIVE_VENDOR_COOKIE)?.value ?? null;
    const { data, response } = await client.GET('/v1/vendors/me');

    if (!response.ok || !data) {
      return {
        memberships: [],
        activeMemberships: [],
        activeMembership: null,
        pendingMemberships: [],
        suspendedMemberships: [],
        permissions: [],
      };
    }

    const raw = data as unknown;
    const memberships: VendorMembership[] = Array.isArray(raw)
      ? (raw as VendorMembership[])
      : [];

    const activeMemberships = memberships.filter(
      (m) => m.status === 'active' && m.vendor.status === 'active'
    );
    const pendingMemberships = memberships.filter(
      (m) => m.vendor.status === 'pending'
    );
    const suspendedMemberships = memberships.filter(
      (m) => m.vendor.status === 'suspended' || m.status === 'suspended'
    );

    const activeMembership = resolveActiveVendorMembership(
      memberships,
      cookieVendorId
    );

    const permissions = activeMembership?.role?.permissions ?? [];

    return {
      memberships,
      activeMemberships,
      activeMembership,
      pendingMemberships,
      suspendedMemberships,
      permissions,
    };
  } catch {
    return {
      memberships: [],
      activeMemberships: [],
      activeMembership: null,
      pendingMemberships: [],
      suspendedMemberships: [],
      permissions: [],
    };
  }
});
