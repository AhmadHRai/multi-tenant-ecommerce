import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

import { getErpVendorContext } from '@/features/erp/context';
import {
  ErpNoVendorState,
  ErpPendingVendorState,
  ErpSuspendedVendorState,
} from '@/features/erp/layout/erp-empty-states';
import { ErpShell } from '@/features/erp/layout/erp-shell';
import { getCurrentPath, getSession } from '@/shared/auth/session';

export default async function DashboardLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    const currentPath = await getCurrentPath();
    const safeRedirect = currentPath.startsWith('/dashboard')
      ? currentPath
      : '/dashboard';
    redirect(`/login?redirect=${encodeURIComponent(safeRedirect)}`);
  }

  const vendorCtx = await getErpVendorContext();

  if (!vendorCtx.activeMembership) {
    if (vendorCtx.pendingMemberships.length > 0) {
      return <ErpPendingVendorState memberships={vendorCtx.pendingMemberships} />;
    }
    if (vendorCtx.suspendedMemberships.length > 0) {
      return (
        <ErpSuspendedVendorState
          memberships={vendorCtx.suspendedMemberships}
        />
      );
    }
    return <ErpNoVendorState />;
  }

  return (
    <ErpShell
      activeMembership={vendorCtx.activeMembership}
      activeMemberships={vendorCtx.activeMemberships}
      userEmail={session.email}
      userName={session.name}
    >
      {children}
    </ErpShell>
  );
}
