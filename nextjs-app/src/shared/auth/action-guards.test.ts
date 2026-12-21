import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mockGetSession = vi.fn();
const mockGetErpVendorContext = vi.fn();

vi.mock('@/shared/auth/session', () => ({
  getSession: () => mockGetSession(),
}));

vi.mock('@/features/erp/context', () => ({
  getErpVendorContext: () => mockGetErpVendorContext(),
}));

import {
  requireActionAuth,
  requireActionVendorAccess,
} from '@/shared/auth/action-guards';
import type { SessionUser } from '@/shared/auth/session';
import type { VendorMembership } from '@/features/erp/types';

const TEST_USER: SessionUser = {
  id: 'user-1',
  email: 'merchant@example.com',
  name: 'Merchant User',
  platformRole: 'buyer',
};

const ACTIVE_MEMBERSHIP: VendorMembership = {
  id: 'mem-1',
  vendorId: 'vendor-1',
  status: 'active',
  role: {
    id: 'role-1',
    name: 'Manager',
    slug: 'manager',
    permissions: ['products.read', 'products.write'],
  },
  vendor: {
    id: 'vendor-1',
    name: 'Demo Store',
    slug: 'demo-store',
    status: 'active',
  },
};

describe('action-guards', () => {
  beforeEach(() => {
    mockGetSession.mockReset();
    mockGetErpVendorContext.mockReset();
  });

  describe('requireActionAuth', () => {
    it('rejects unauthenticated callers with 401', async () => {
      mockGetSession.mockResolvedValue(null);

      const result = await requireActionAuth();

      expect(result).toEqual({
        ok: false,
        error: 'Please sign in to continue.',
        status: 401,
      });
    });

    it('returns the verified session user when authenticated', async () => {
      mockGetSession.mockResolvedValue(TEST_USER);

      const result = await requireActionAuth();

      expect(result).toEqual({
        ok: true,
        data: TEST_USER,
      });
    });
  });

  describe('requireActionVendorAccess', () => {
    it('rejects unauthenticated callers before reading vendor context', async () => {
      mockGetSession.mockResolvedValue(null);

      const result = await requireActionVendorAccess('vendor-1', 'products.write');

      expect(result).toEqual({
        ok: false,
        error: 'Please sign in to continue.',
        status: 401,
      });
      expect(mockGetErpVendorContext).not.toHaveBeenCalled();
    });

    it('rejects blank vendorId with 400', async () => {
      mockGetSession.mockResolvedValue(TEST_USER);

      const result = await requireActionVendorAccess('   ');

      expect(result).toEqual({
        ok: false,
        error: 'Vendor context is required.',
        status: 400,
      });
      expect(mockGetErpVendorContext).not.toHaveBeenCalled();
    });

    it('rejects callers without an active membership for the requested vendor', async () => {
      mockGetSession.mockResolvedValue(TEST_USER);
      mockGetErpVendorContext.mockResolvedValue({
        activeMemberships: [ACTIVE_MEMBERSHIP],
      });

      const result = await requireActionVendorAccess('vendor-other');

      expect(result).toEqual({
        ok: false,
        error: 'You do not have active access to this vendor workspace.',
        status: 403,
      });
    });

    it('rejects callers lacking the required permission', async () => {
      mockGetSession.mockResolvedValue(TEST_USER);
      mockGetErpVendorContext.mockResolvedValue({
        activeMemberships: [ACTIVE_MEMBERSHIP],
      });

      const result = await requireActionVendorAccess('vendor-1', 'settings.manage');

      expect(result).toEqual({
        ok: false,
        error: 'You do not have permission to perform this action.',
        status: 403,
      });
    });

    it('passes when active membership and required permission match (including wildcard)', async () => {
      mockGetSession.mockResolvedValue(TEST_USER);
      mockGetErpVendorContext.mockResolvedValue({
        activeMemberships: [ACTIVE_MEMBERSHIP],
      });

      const direct = await requireActionVendorAccess('vendor-1', 'products.write');
      expect(direct).toEqual({
        ok: true,
        data: {
          user: TEST_USER,
          membership: ACTIVE_MEMBERSHIP,
          permissions: ['products.read', 'products.write'],
        },
      });

      const wildcardMembership: VendorMembership = {
        ...ACTIVE_MEMBERSHIP,
        role: {
          id: 'role-owner',
          name: 'Owner',
          slug: 'owner',
          permissions: ['*'],
        },
      };
      mockGetErpVendorContext.mockResolvedValue({
        activeMemberships: [wildcardMembership],
      });

      const wildcard = await requireActionVendorAccess('vendor-1', 'settings.manage');
      expect(wildcard.ok).toBe(true);
    });
  });
});
