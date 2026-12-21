import {
  fetchStockTransfers,
  fetchVendorVariantOptions,
  fetchVendorWarehouses,
} from '@/features/erp/api';
import { getErpVendorContext } from '@/features/erp/context';
import { ErpAccessDeniedState } from '@/features/erp/layout/erp-empty-states';
import { TransfersView } from '@/features/erp/inventory/transfers-view';
import { hasVendorPermission } from '@/features/erp/permissions';

export default async function DashboardTransfersPage({
  searchParams,
}: {
  readonly searchParams: Promise<{
    readonly create?: string;
    readonly variantId?: string;
    readonly fromWarehouseId?: string;
  }>;
}) {
  const [vendorCtx, params] = await Promise.all([
    getErpVendorContext(),
    searchParams,
  ]);
  const vendorId = vendorCtx.activeMembership?.vendor.id;
  if (!vendorId) return null;
  if (!hasVendorPermission(vendorCtx.permissions, 'inventory:read')) {
    return <ErpAccessDeniedState moduleName="Stock Transfers" />;
  }

  const [transfers, warehouses, variants] = await Promise.all([
    fetchStockTransfers(vendorId),
    fetchVendorWarehouses(vendorId),
    fetchVendorVariantOptions(vendorId),
  ]);

  return (
    <TransfersView
      vendorId={vendorId}
      transfers={transfers.items}
      warehouses={warehouses}
      variants={variants}
      canWrite={hasVendorPermission(vendorCtx.permissions, 'transfers:write')}
      initialCreate={params.create === '1'}
      initialVariantId={params.variantId}
      initialFromWarehouseId={params.fromWarehouseId}
    />
  );
}
