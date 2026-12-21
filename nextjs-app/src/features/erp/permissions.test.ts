import { describe, expect, it } from 'vitest';

import {
  filterNavGroupsByPermissions,
  hasVendorPermission,
  resolveActiveVendorMembership,
} from '@/features/erp/permissions';
import { resolveAnalyticsDateRange } from '@/features/erp/analytics/date-range';
import type { VendorMembership } from '@/features/erp/types';

const SAMPLE_MEMBERSHIPS: readonly VendorMembership[] = [
  {
    id: 'm1',
    vendorId: 'v1',
    status: 'active',
    role: { id: 'r1', name: 'Owner', slug: 'owner', permissions: ['*'] },
    vendor: { id: 'v1', name: 'Alpha Store', slug: 'alpha', status: 'active' },
  },
  {
    id: 'm2',
    vendorId: 'v2',
    status: 'active',
    role: {
      id: 'r2',
      name: 'Clerk',
      slug: 'inventory_clerk',
      permissions: ['inventory:read', 'inventory:write'],
    },
    vendor: { id: 'v2', name: 'Beta Store', slug: 'beta', status: 'active' },
  },
  {
    id: 'm3',
    vendorId: 'v3',
    status: 'active',
    role: { id: 'r3', name: 'Owner', slug: 'owner', permissions: ['*'] },
    vendor: { id: 'v3', name: 'Pending Co', slug: 'pending', status: 'pending' },
  },
];

describe('ERP permissions & multi-vendor resolution', () => {
  it('supports wildcard and granular vendor permissions', () => {
    expect(hasVendorPermission(['*'], 'orders:fulfill')).toBe(true);
    expect(hasVendorPermission(['inventory:read'], 'inventory:read')).toBe(true);
    expect(hasVendorPermission(['inventory:read'], 'orders:fulfill')).toBe(false);
  });

  it('filters sidebar nav groups by active role permissions', () => {
    const groups = filterNavGroupsByPermissions(['inventory:read']);
    expect(groups.length).toBe(1);
    expect(groups[0]?.label).toBe('Inventory & Supply Chain');
  });

  it('resolves active vendor from cookie without hardcoding index 0', () => {
    const resolved = resolveActiveVendorMembership(SAMPLE_MEMBERSHIPS, 'v2');
    expect(resolved?.vendor.id).toBe('v2');

    // Ignores pending vendor cookie and falls back to first active
    const fallback = resolveActiveVendorMembership(SAMPLE_MEMBERSHIPS, 'v3');
    expect(fallback?.vendor.id).toBe('v1');
  });

  it('computes analytics date ranges and granularities', () => {
    const fixed = new Date('2026-06-15T00:00:00.000Z');
    expect(resolveAnalyticsDateRange('7d', fixed).granularity).toBe('day');
    expect(resolveAnalyticsDateRange('90d', fixed).granularity).toBe('week');
    expect(resolveAnalyticsDateRange('1y', fixed).granularity).toBe('month');
    expect(resolveAnalyticsDateRange('invalid', fixed).key).toBe('30d');
  });
});
