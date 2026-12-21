import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

class RedirectError extends Error {
  readonly url: string;
  constructor(url: string) {
    super(`NEXT_REDIRECT:${url}`);
    this.name = 'RedirectError';
    this.url = url;
  }
}

const mockRedirect = vi.fn<(url: string) => never>((url: string) => {
  throw new RedirectError(url);
});
const mockCookieGet = vi.fn<(name: string) => { value: string } | undefined>();
const mockGetSession = vi.fn<() => Promise<SessionUser | null>>();
const mockGetCurrentPath = vi.fn<() => Promise<string>>();
const mockApiGet = vi.fn<
  (path: string) => Promise<{ data?: unknown; response: { ok: boolean } }>
>();

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: mockCookieGet,
  })),
}));

vi.mock('@/shared/auth/session', () => ({
  getSession: () => mockGetSession(),
  getCurrentPath: () => mockGetCurrentPath(),
}));

vi.mock('@/shared/api/client', () => ({
  createServerApiClient: vi.fn(async () => ({
    GET: mockApiGet,
  })),
}));

import { ACTIVE_VENDOR_COOKIE } from '@/shared/auth/cookie-names';
import {
  requireAuth,
  requirePlatformRole,
  requireVendorAccess,
  type VendorMembershipSummary,
} from '@/shared/auth/guards';
import type { SessionUser } from '@/shared/auth/session';

const BUYER_USER: SessionUser = {
  id: 'user-buyer',
  email: 'buyer@mtecom.com',
  name: 'Buyer',
  platformRole: 'buyer',
};

const ADMIN_USER: SessionUser = {
  id: 'user-admin',
  email: 'admin@mtecom.com',
  name: 'Admin',
  platformRole: 'platform_admin',
};

function makeMembership(
  overrides: Partial<VendorMembershipSummary> = {}
): VendorMembershipSummary {
  return {
    id: 'mem-1',
    vendorId: 'vendor-1',
    status: 'active',
    role: {
      id: 'role-1',
      slug: 'manager',
      name: 'Manager',
      permissions: ['products.read', 'products.write'],
    },
    vendor: {
      id: 'vendor-1',
      name: 'Alpha Store',
      slug: 'alpha-store',
      status: 'active',
    },
    ...overrides,
  };
}

async function expectRedirect(
  fn: () => Promise<unknown>,
  expectedUrl: string
): Promise<void> {
  await expect(fn()).rejects.toMatchObject({
    name: 'RedirectError',
    url: expectedUrl,
  });
}

describe('shared/auth/guards', () => {
  beforeEach(() => {
    mockRedirect.mockClear();
    mockCookieGet.mockReset();
    mockGetSession.mockReset();
    mockGetCurrentPath.mockReset();
    mockApiGet.mockReset();
    mockGetCurrentPath.mockResolvedValue('/dashboard/orders');
  });

  describe('requireAuth', () => {
    it('returns the verified SessionUser when authenticated', async () => {
      mockGetSession.mockResolvedValue(BUYER_USER);

      await expect(requireAuth()).resolves.toEqual(BUYER_USER);
      expect(mockRedirect).not.toHaveBeenCalled();
    });

    it('redirects unauthenticated callers to /login with current pathname', async () => {
      mockGetSession.mockResolvedValue(null);
      mockGetCurrentPath.mockResolvedValue('/account/orders');

      await expectRedirect(
        () => requireAuth(),
        '/login?redirect=%2Faccount%2Forders'
      );
    });

    it('uses explicit redirectTo without querying current path', async () => {
      mockGetSession.mockResolvedValue(null);

      await expectRedirect(
        () => requireAuth('/checkout?step=2'),
        '/login?redirect=%2Fcheckout%3Fstep%3D2'
      );
      expect(mockGetCurrentPath).not.toHaveBeenCalled();
    });
  });

  describe('requirePlatformRole', () => {
    it('allows users with an authorized platform role', async () => {
      mockGetSession.mockResolvedValue(ADMIN_USER);

      await expect(
        requirePlatformRole(['platform_admin', 'platform_ops'])
      ).resolves.toEqual(ADMIN_USER);
    });

    it('redirects non-platform-staff users to /account (fail closed)', async () => {
      mockGetSession.mockResolvedValue(BUYER_USER);

      await expectRedirect(
        () => requirePlatformRole(['platform_admin', 'platform_support']),
        '/account'
      );
    });

    it('redirects unauthenticated users to /login before checking role', async () => {
      mockGetSession.mockResolvedValue(null);
      mockGetCurrentPath.mockResolvedValue('/admin');

      await expectRedirect(
        () => requirePlatformRole(['platform_admin']),
        '/login?redirect=%2Fadmin'
      );
    });
  });

  describe('requireVendorAccess', () => {
    it('redirects unauthenticated callers to /login without calling /v1/vendors/me', async () => {
      mockGetSession.mockResolvedValue(null);

      await expectRedirect(
        () => requireVendorAccess(),
        '/login?redirect=%2Fdashboard%2Forders'
      );
      expect(mockApiGet).not.toHaveBeenCalled();
    });

    it('redirects to /account/become-vendor when /v1/vendors/me fails or returns invalid data', async () => {
      mockGetSession.mockResolvedValue(BUYER_USER);

      mockApiGet.mockResolvedValueOnce({
        data: undefined,
        response: { ok: false },
      });
      await expectRedirect(
        () => requireVendorAccess(),
        '/account/become-vendor'
      );

      mockApiGet.mockResolvedValueOnce({
        data: { invalid: true },
        response: { ok: true },
      });
      await expectRedirect(
        () => requireVendorAccess(),
        '/account/become-vendor'
      );
    });

    it('redirects to /account/become-vendor when all memberships or vendors are suspended/inactive', async () => {
      mockGetSession.mockResolvedValue(BUYER_USER);
      mockApiGet.mockResolvedValue({
        data: [
          makeMembership({ id: 'mem-suspended', status: 'suspended' }),
          makeMembership({
            id: 'mem-vendor-suspended',
            vendorId: 'vendor-2',
            vendor: {
              id: 'vendor-2',
              name: 'Suspended Store',
              slug: 'suspended-store',
              status: 'suspended',
            },
          }),
        ],
        response: { ok: true },
      });

      await expectRedirect(
        () => requireVendorAccess(),
        '/account/become-vendor'
      );
    });

    it('resolves requestedVendorId when active and redirects to /dashboard if unauthorized or suspended', async () => {
      mockGetSession.mockResolvedValue(BUYER_USER);
      const activeA = makeMembership({ id: 'mem-a', vendorId: 'vendor-a' });
      const activeB = makeMembership({
        id: 'mem-b',
        vendorId: 'vendor-b',
        vendor: {
          id: 'vendor-b',
          name: 'Beta Store',
          slug: 'beta-store',
          status: 'active',
        },
      });
      const suspendedC = makeMembership({
        id: 'mem-c',
        vendorId: 'vendor-c',
        vendor: {
          id: 'vendor-c',
          name: 'Gamma Store',
          slug: 'gamma-store',
          status: 'suspended',
        },
      });

      mockApiGet.mockResolvedValue({
        data: [activeA, activeB, suspendedC],
        response: { ok: true },
      });

      const ctx = await requireVendorAccess('vendor-b');
      expect(ctx.activeMembership.vendorId).toBe('vendor-b');
      expect(ctx.memberships.map((m) => m.vendorId)).toEqual([
        'vendor-a',
        'vendor-b',
      ]);

      await expectRedirect(
        () => requireVendorAccess('vendor-c'),
        '/dashboard'
      );
      await expectRedirect(
        () => requireVendorAccess('vendor-unknown'),
        '/dashboard'
      );
    });

    it('resolves active vendor from active_vendor_id cookie and falls back to first active membership', async () => {
      mockGetSession.mockResolvedValue(BUYER_USER);
      const activeA = makeMembership({ id: 'mem-a', vendorId: 'vendor-a' });
      const activeB = makeMembership({
        id: 'mem-b',
        vendorId: 'vendor-b',
        vendor: {
          id: 'vendor-b',
          name: 'Beta Store',
          slug: 'beta-store',
          status: 'active',
        },
      });
      mockApiGet.mockResolvedValue({
        data: [activeA, activeB],
        response: { ok: true },
      });

      mockCookieGet.mockImplementation((name) =>
        name === ACTIVE_VENDOR_COOKIE ? { value: 'vendor-b' } : undefined
      );
      const fromCookie = await requireVendorAccess();
      expect(fromCookie.activeMembership.vendorId).toBe('vendor-b');

      mockCookieGet.mockImplementation((name) =>
        name === ACTIVE_VENDOR_COOKIE ? { value: 'vendor-nonexistent' } : undefined
      );
      const fallback = await requireVendorAccess();
      expect(fallback.activeMembership.vendorId).toBe('vendor-a');
    });

    it('enforces requiredPermissions with exact match and wildcard support', async () => {
      mockGetSession.mockResolvedValue(BUYER_USER);
      const limited = makeMembership({
        role: {
          id: 'role-staff',
          slug: 'staff',
          name: 'Staff',
          permissions: ['products.read'],
        },
      });
      mockApiGet.mockResolvedValueOnce({
        data: [limited],
        response: { ok: true },
      });

      const okCtx = await requireVendorAccess('vendor-1', ['products.read']);
      expect(okCtx.hasPermission('products.read')).toBe(true);
      expect(okCtx.hasPermission('settings.manage')).toBe(false);

      mockApiGet.mockResolvedValueOnce({
        data: [limited],
        response: { ok: true },
      });
      await expectRedirect(
        () => requireVendorAccess('vendor-1', ['products.read', 'settings.manage']),
        '/dashboard'
      );

      const owner = makeMembership({
        role: {
          id: 'role-owner',
          slug: 'owner',
          name: 'Owner',
          permissions: ['*'],
        },
      });
      mockApiGet.mockResolvedValueOnce({
        data: [owner],
        response: { ok: true },
      });

      const ownerCtx = await requireVendorAccess('vendor-1', ['settings.manage']);
      expect(ownerCtx.hasPermission('anything.at.all')).toBe(true);
    });
  });
});
