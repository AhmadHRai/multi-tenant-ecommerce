import { getAdminAuditLogs } from '@/features/admin/api';
import { AdminAuditLogView } from '@/features/admin/audit/admin-audit-log-view';
import { requirePlatformRole } from '@/shared/auth/guards';

interface AdminAuditLogPageProps {
  readonly searchParams: Promise<{
    page?: string;
    action?: string;
    entityType?: string;
    vendorId?: string;
  }>;
}

export default async function AdminAuditLogPage({
  searchParams,
}: AdminAuditLogPageProps) {
  await requirePlatformRole(['platform_admin']);
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const action = params.action ?? '';
  const entityType = params.entityType ?? '';

  const result = await getAdminAuditLogs({
    page,
    limit: 20,
    action,
    entityType,
    vendorId: params.vendorId,
  });

  return (
    <AdminAuditLogView
      logs={result.data}
      meta={result.meta}
      initialAction={action}
      initialEntityType={entityType}
      initialVendorId={params.vendorId}
    />
  );
}
