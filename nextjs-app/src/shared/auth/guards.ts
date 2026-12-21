import 'server-only';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { createServerApiClient } from '@/shared/api/client';
import { ACTIVE_VENDOR_COOKIE } from '@/shared/auth/cookie-names';
import {
  getCurrentPath,
  getSession,
  type PlatformRole,
  type SessionUser,
} from '@/shared/auth/session';

const vendorMembershipSchema = z.object({
  id: z.string(),
  vendorId: z.string(),
  status: z.string(),
  role: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    permissions: z.array(z.string()),
  }),
  vendor: z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    status: z.string(),
  }),
});

export type VendorMembershipSummary = z.infer<typeof vendorMembershipSchema>;

export interface VendorAccessContext {
  readonly user: SessionUser;
  readonly activeMembership: VendorMembershipSummary;
  readonly memberships: readonly VendorMembershipSummary[];
  readonly hasPermission: (permission: string) => boolean;
}

/**
 * Ensures the request has a cryptographically verified session.
 * Redirects unauthenticated users to `/login?redirect=...`.
 */
export async function requireAuth(redirectTo?: string): Promise<SessionUser> {
  const user = await getSession();
  if (user) return user;

  const target = redirectTo ?? (await getCurrentPath());
  const params = new URLSearchParams({ redirect: target });
  redirect(`/login?${params.toString()}`);
}

/**
 * Ensures the authenticated user holds one of the allowed platform roles.
 * Redirects unauthorized users to `/account`.
 */
export async function requirePlatformRole(
  allowedRoles: readonly PlatformRole[]
): Promise<SessionUser> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.platformRole)) {
    redirect('/account');
  }
  return user;
}

/**
 * Verifies live vendor membership via `GET /vendors/me` (never trusting stale JWT claims).
 * Resolves the active vendor from `requestedVendorId`, `active_vendor_id` cookie, or
 * the first active vendor membership. Redirects to `/account/become-vendor` if none exist.
 */
export async function requireVendorAccess(
  requestedVendorId?: string,
  requiredPermissions?: readonly string[]
): Promise<VendorAccessContext> {
  const user = await requireAuth();
  const api = await createServerApiClient();
  const { data, response } = await api.GET('/v1/vendors/me');

  if (!response.ok || !data) {
    redirect('/account/become-vendor');
  }

  const parsed = z.array(vendorMembershipSchema).safeParse(data);
  if (!parsed.success) {
    redirect('/account/become-vendor');
  }

  const activeMemberships = parsed.data.filter(
    (m) => m.status === 'active' && m.vendor.status === 'active'
  );

  if (activeMemberships.length === 0) {
    redirect('/account/become-vendor');
  }

  let activeMembership: VendorMembershipSummary | undefined;

  if (requestedVendorId) {
    activeMembership = activeMemberships.find(
      (m) => m.vendorId === requestedVendorId
    );
    if (!activeMembership) {
      redirect('/dashboard');
    }
  } else {
    const cookieVendorId = (await cookies()).get(ACTIVE_VENDOR_COOKIE)?.value;
    activeMembership =
      (cookieVendorId
        ? activeMemberships.find((m) => m.vendorId === cookieVendorId)
        : undefined) ?? activeMemberships[0];
  }

  if (!activeMembership) {
    redirect('/account/become-vendor');
  }

  const permissionSet = new Set(activeMembership.role.permissions);
  const hasPermission = (permission: string): boolean =>
    permissionSet.has('*') || permissionSet.has(permission);

  if (
    requiredPermissions &&
    requiredPermissions.length > 0 &&
    !requiredPermissions.every((perm) => hasPermission(perm))
  ) {
    redirect('/dashboard');
  }

  return {
    user,
    activeMembership,
    memberships: activeMemberships,
    hasPermission,
  };
}
