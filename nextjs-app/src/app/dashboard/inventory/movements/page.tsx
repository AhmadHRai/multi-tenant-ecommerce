import { Suspense } from 'react';

import {
  fetchStockMovements,
  fetchVendorWarehouses,
} from '@/features/erp/api';
import { getErpVendorContext } from '@/features/erp/context';
import { ErpAccessDeniedState } from '@/features/erp/layout/erp-empty-states';
import { MovementsView } from '@/features/erp/inventory/movements-view';
import { hasVendorPermission } from '@/features/erp/permissions';

export default async function DashboardInventoryMovementsPage({
  searchParams,
}: {
  readonly searchParams: Promise<{
    readonly warehouseId?: string;
    readonly variantId?: string;
    readonly reason?: string;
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
    return <ErpAccessDeniedState moduleName="Stock Movements Ledger" />;
  }

  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);

  const [movements, warehouses] = await Promise.all([
    fetchStockMovements(vendorId, {
      warehouseId: params.warehouseId,
      variantId: params.variantId,
      reason: params.reason,
      page,
      limit: 25,
    }),
    fetchVendorWarehouses(vendorId),
  ]);

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <MovementsView data={movements} warehouses={warehouses} />
    </Suspense>
  );
}
