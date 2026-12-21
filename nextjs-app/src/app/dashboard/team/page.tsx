import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import {
  fetchVendorMembers,
  fetchVendorRoles,
} from '@/features/erp/team/api';
import { TeamView } from '@/features/erp/team/team-view';
import { EmptyState } from '@/shared/ui/empty-state';

export default async function DashboardTeamPage() {
  const vendorCtx = await getErpVendorContext();
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'team:read')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to view team members."
      />
    );
  }

  const [members, roles] = await Promise.all([
    fetchVendorMembers(active.vendor.id),
    fetchVendorRoles(active.vendor.id),
  ]);

  return (
    <TeamView
      vendorId={active.vendor.id}
      members={members}
      roles={roles}
      canManage={hasVendorPermission(vendorCtx.permissions, 'team:manage')}
    />
  );
}
