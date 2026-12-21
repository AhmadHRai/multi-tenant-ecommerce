import { Suspense } from 'react';

import {
  fetchInventoryLevels,
  fetchVendorWarehouses,
} from '@/features/erp/api';
import { getErpVendorContext } from '@/features/erp/context';
import { ErpAccessDeniedState } from '@/features/erp/layout/erp-empty-states';
import { InventoryLevelsView } from '@/features/erp/inventory/inventory-levels-view';
import { hasVendorPermission } from '@/features/erp/permissions';

export default async function DashboardInventoryPage({
  searchParams,
}: {
  readonly searchParams: Promise<{
    readonly warehouseId?: string;
    readonly lowStockOnly?: string;
    readonly search?: string;
    readonly page?: string;
  }>;
}) {
  const [vendorCtx, params] = await Promise.all([
    getErpVendorContext(),
    searchParams,
  ]);
  const vendorId = vendorCtx.activeMembership?.vendor.id;
  if (!vendorId) return null;
  if (!hasVendorPermission(vendorCtx.permissions, 'inventory:read')) {
    return <ErpAccessDeniedState moduleName="Inventory Stock Levels" />;
  }

  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const lowStockOnly = params.lowStockOnly === 'true';

  const [levels, warehouses] = await Promise.all([
    fetchInventoryLevels(vendorId, {
      warehouseId: params.warehouseId,
      lowStockOnly,
      search: params.search,
      page,
      limit: 20,
    }),
    fetchVendorWarehouses(vendorId),
  ]);

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <InventoryLevelsView
        vendorId={vendorId}
        data={levels}
        warehouses={warehouses}
        canWrite={hasVendorPermission(vendorCtx.permissions, 'inventory:write')}
      />
    </Suspense>
  );
}
