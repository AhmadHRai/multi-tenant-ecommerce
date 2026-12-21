import { fetchVendorSuppliers } from '@/features/erp/api';
import { getErpVendorContext } from '@/features/erp/context';
import { ErpAccessDeniedState } from '@/features/erp/layout/erp-empty-states';
import { hasVendorPermission } from '@/features/erp/permissions';
import { SuppliersView } from '@/features/erp/purchasing/suppliers-view';

export default async function DashboardSuppliersPage() {
  const vendorCtx = await getErpVendorContext();
  const vendorId = vendorCtx.activeMembership?.vendor.id;
  if (!vendorId) return null;
  if (!hasVendorPermission(vendorCtx.permissions, 'inventory:read')) {
    return <ErpAccessDeniedState moduleName="Suppliers" />;
  }

  const suppliers = await fetchVendorSuppliers(vendorId);

  return (
    <SuppliersView
      vendorId={vendorId}
      suppliers={suppliers.items}
      canWrite={hasVendorPermission(vendorCtx.permissions, 'suppliers:write')}
    />
  );
}
