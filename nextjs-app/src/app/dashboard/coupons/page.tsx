import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import { fetchVendorCoupons } from '@/features/erp/marketing/api';
import { CouponsView } from '@/features/erp/marketing/coupons-view';
import { EmptyState } from '@/shared/ui/empty-state';

export default async function DashboardCouponsPage() {
  const vendorCtx = await getErpVendorContext();
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'coupons:read')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to view coupons."
      />
    );
  }

  const coupons = await fetchVendorCoupons(active.vendor.id);

  return (
    <CouponsView
      vendorId={active.vendor.id}
      coupons={coupons}
      canWrite={hasVendorPermission(vendorCtx.permissions, 'coupons:write')}
    />
  );
}
