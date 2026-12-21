import { getAdminOverview, getAdminVendors } from '@/features/admin/api';
import { AdminOverviewView } from '@/features/admin/overview/admin-overview-view';
import { ADMIN_STAFF_ROLES } from '@/features/admin/permissions';
import { requirePlatformRole } from '@/shared/auth/guards';

export default async function AdminOverviewPage() {
  const user = await requirePlatformRole(ADMIN_STAFF_ROLES);
  const [overview, pendingVendorsResult] = await Promise.all([
    user.platformRole === 'platform_support'
      ? Promise.resolve(null)
      : getAdminOverview(),
    getAdminVendors({ limit: 100, status: 'pending' }),
  ]);

  return (
    <AdminOverviewView
      overview={overview}
      vendors={pendingVendorsResult.data}
      role={user.platformRole}
    />
  );
}
