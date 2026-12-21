import { fetchVendorWarehouses } from '@/features/erp/api';
import { getErpVendorContext } from '@/features/erp/context';
import { ErpAccessDeniedState } from '@/features/erp/layout/erp-empty-states';
import { WarehousesView } from '@/features/erp/inventory/warehouses-view';
import { hasVendorPermission } from '@/features/erp/permissions';

export default async function DashboardWarehousesPage() {
  const vendorCtx = await getErpVendorContext();
  const vendorId = vendorCtx.activeMembership?.vendor.id;
  if (!vendorId) return null;
  if (!hasVendorPermission(vendorCtx.permissions, 'inventory:read')) {
    return <ErpAccessDeniedState moduleName="Warehouses" />;
  }

  const warehouses = await fetchVendorWarehouses(vendorId);

  return (
    <WarehousesView
      vendorId={vendorId}
      warehouses={warehouses}
      canWrite={hasVendorPermission(vendorCtx.permissions, 'warehouses:write')}
    />
  );
}
