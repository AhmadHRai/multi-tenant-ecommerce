import 'server-only';

import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import type { VendorMembership } from '@/features/erp/types';
import { getSession, type SessionUser } from '@/shared/auth/session';
import { err, ok, type ActionResult } from '@/shared/http/result';

export interface ActionVendorContext {
  readonly user: SessionUser;
  readonly membership: VendorMembership;
  readonly permissions: readonly string[];
}

/**
 * Verifies that the Server Action caller has a valid cryptographically verified
 * JWT session. Returns a typed `ActionResult` instead of redirecting.
 */
export async function requireActionAuth(): Promise<ActionResult<SessionUser>> {
  const user = await getSession();
  if (!user) {
    return err('Please sign in to continue.', { status: 401 });
  }
  return ok(user);
}

/**
 * Verifies that the Server Action caller is authenticated, holds an active
 * membership in `vendorId`, and (if specified) possesses `permission`.
 */
export async function requireActionVendorAccess(
  vendorId: string,
  permission?: string
): Promise<ActionResult<ActionVendorContext>> {
  const auth = await requireActionAuth();
  if (!auth.ok) {
    return auth;
  }

  const normalizedVendorId = vendorId.trim();
  if (normalizedVendorId.length === 0) {
    return err('Vendor context is required.', { status: 400 });
  }

  const vendorCtx = await getErpVendorContext();
  const membership = vendorCtx.activeMemberships.find(
    (m) => m.vendorId === normalizedVendorId || m.vendor.id === normalizedVendorId
  );

  if (!membership) {
    return err('You do not have active access to this vendor workspace.', {
      status: 403,
    });
  }

  const permissions = membership.role?.permissions ?? [];
  if (permission && !hasVendorPermission(permissions, permission)) {
    return err('You do not have permission to perform this action.', {
      status: 403,
    });
  }

  return ok({
    user: auth.data,
    membership,
    permissions,
  });
}
