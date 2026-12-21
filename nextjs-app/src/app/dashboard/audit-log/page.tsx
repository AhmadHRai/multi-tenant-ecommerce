import { Suspense } from 'react';

import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import { fetchVendorAuditLogs } from '@/features/erp/audit/api';
import { AuditLogView } from '@/features/erp/audit/audit-log-view';
import { EmptyState } from '@/shared/ui/empty-state';

interface AuditLogPageProps {
  readonly searchParams: Promise<{
    readonly page?: string;
    readonly action?: string;
    readonly entityType?: string;
  }>;
}

export default async function DashboardAuditLogPage({
  searchParams,
}: AuditLogPageProps) {
  const [params, vendorCtx] = await Promise.all([
    searchParams,
    getErpVendorContext(),
  ]);
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'audit:read')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to view the audit log."
      />
    );
  }

  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const logs = await fetchVendorAuditLogs(active.vendor.id, {
    action: params.action,
    entityType: params.entityType,
    page,
    limit: 25,
  });

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <AuditLogView logs={logs} />
    </Suspense>
  );
}
