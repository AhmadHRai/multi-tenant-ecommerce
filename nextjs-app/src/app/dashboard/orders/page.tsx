import { Suspense } from 'react';

import { fetchVendorOrders } from '@/features/erp/api';
import { getErpVendorContext } from '@/features/erp/context';
import { ErpAccessDeniedState } from '@/features/erp/layout/erp-empty-states';
import { OrdersView } from '@/features/erp/orders/orders-view';
import { hasVendorPermission } from '@/features/erp/permissions';

export default async function DashboardOrdersPage() {
  const vendorCtx = await getErpVendorContext();
  const vendorId = vendorCtx.activeMembership?.vendor.id;
  if (!vendorId) return null;
  if (!hasVendorPermission(vendorCtx.permissions, 'orders:read')) {
    return <ErpAccessDeniedState moduleName="Orders & Fulfillment" />;
  }

  const orders = await fetchVendorOrders(vendorId);
  const canFulfill = hasVendorPermission(
    vendorCtx.permissions,
    'orders:fulfill'
  );

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <OrdersView
        vendorId={vendorId}
        initialOrders={orders}
        canFulfill={canFulfill}
      />
    </Suspense>
  );
}
