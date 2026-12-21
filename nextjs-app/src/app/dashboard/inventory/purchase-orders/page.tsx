import {
  fetchPurchaseOrders,
  fetchVendorSuppliers,
  fetchVendorVariantOptions,
  fetchVendorWarehouses,
} from '@/features/erp/api';
import { getErpVendorContext } from '@/features/erp/context';
import { ErpAccessDeniedState } from '@/features/erp/layout/erp-empty-states';
import { hasVendorPermission } from '@/features/erp/permissions';
import { PurchaseOrdersView } from '@/features/erp/purchasing/purchase-orders-view';

export default async function DashboardPurchaseOrdersPage({
  searchParams,
}: {
  readonly searchParams: Promise<{
    readonly create?: string;
    readonly supplierId?: string;
    readonly variantId?: string;
    readonly warehouseId?: string;
    readonly qty?: string;
  }>;
}) {
  const [vendorCtx, params] = await Promise.all([
    getErpVendorContext(),
    searchParams,
  ]);
  const vendorId = vendorCtx.activeMembership?.vendor.id;
  if (!vendorId) return null;
  if (!hasVendorPermission(vendorCtx.permissions, 'inventory:read')) {
    return <ErpAccessDeniedState moduleName="Purchase Orders" />;
  }

  const [pos, suppliers, warehouses, variants] = await Promise.all([
    fetchPurchaseOrders(vendorId),
    fetchVendorSuppliers(vendorId),
    fetchVendorWarehouses(vendorId),
    fetchVendorVariantOptions(vendorId),
  ]);

  const initialQty = params.qty ? Number.parseInt(params.qty, 10) : undefined;

  return (
    <PurchaseOrdersView
      vendorId={vendorId}
      purchaseOrders={pos.items}
      suppliers={suppliers.items}
      warehouses={warehouses}
      variants={variants}
      canWrite={hasVendorPermission(
        vendorCtx.permissions,
        'purchase_orders:write'
      )}
      initialCreate={params.create === '1'}
      initialSupplierId={params.supplierId}
      initialVariantId={params.variantId}
      initialWarehouseId={params.warehouseId}
      initialQty={Number.isNaN(initialQty) ? undefined : initialQty}
    />
  );
}
