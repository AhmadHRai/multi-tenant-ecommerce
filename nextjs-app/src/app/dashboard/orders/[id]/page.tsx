import { notFound } from 'next/navigation';

import {
  fetchVendorOrderDetail,
  fetchVendorWarehouses,
} from '@/features/erp/api';
import { getErpVendorContext } from '@/features/erp/context';
import { ErpAccessDeniedState } from '@/features/erp/layout/erp-empty-states';
import { OrderDetailView } from '@/features/erp/orders/order-detail-view';
import { hasVendorPermission } from '@/features/erp/permissions';

export default async function DashboardOrderDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  const [vendorCtx, { id }] = await Promise.all([
    getErpVendorContext(),
    params,
  ]);

  const vendor = vendorCtx.activeMembership?.vendor;
  if (!vendor) return null;
  if (!hasVendorPermission(vendorCtx.permissions, 'orders:read')) {
    return <ErpAccessDeniedState moduleName="Order Details" />;
  }

  const [order, warehouses] = await Promise.all([
    fetchVendorOrderDetail(vendor.id, id),
    fetchVendorWarehouses(vendor.id),
  ]);

  if (!order) {
    notFound();
  }

  return (
    <OrderDetailView
      vendorId={vendor.id}
      vendorName={vendor.name}
      order={order}
      warehouses={warehouses}
      canFulfill={hasVendorPermission(vendorCtx.permissions, 'orders:fulfill')}
      canShip={hasVendorPermission(vendorCtx.permissions, 'shipments:write')}
      canManageReturns={hasVendorPermission(
        vendorCtx.permissions,
        'returns:manage'
      )}
    />
  );
}
