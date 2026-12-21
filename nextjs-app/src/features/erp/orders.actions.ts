'use server';

import { executeVendorMutation } from '@/features/erp/action-helpers';
import type { ActionResult } from '@/shared/http/result';

export type OrderStatusValue =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'return_requested'
  | 'return_approved'
  | 'return_rejected'
  | 'refunded';

export async function updateOrderStatusAction(params: {
  readonly vendorId: string;
  readonly orderId: string;
  readonly status: OrderStatusValue;
  readonly restock?: boolean;
}): Promise<ActionResult<{ readonly orderId: string; readonly status: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: params.status === 'refunded' ? 'orders:refund' : 'orders:fulfill',
    errorMessage: 'Unable to update order status.',
    catchMessage: 'Unable to update order status. Please try again.',
    revalidatePaths: [
      '/dashboard/orders',
      `/dashboard/orders/${params.orderId}`,
      '/dashboard',
    ],
    execute: (client) =>
      client.PATCH('/v1/vendors/{vendorId}/orders/{id}/status', {
        params: { path: { vendorId: params.vendorId, id: params.orderId } },
        body: {
          status: params.status,
          restock: params.restock,
        },
      }),
    result: { orderId: params.orderId, status: params.status },
  });
}

export async function createShipmentAction(params: {
  readonly vendorId: string;
  readonly orderId: string;
  readonly warehouseId?: string;
  readonly carrier: string;
  readonly trackingNumber: string;
  readonly trackingUrl?: string;
  readonly notes?: string;
  readonly idempotencyKey: string;
}): Promise<ActionResult<{ readonly orderId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'orders:fulfill',
    errorMessage: 'Unable to create shipment.',
    catchMessage: 'Unable to create shipment. Please try again.',
    revalidatePaths: [
      '/dashboard/orders',
      `/dashboard/orders/${params.orderId}`,
      '/dashboard/inventory',
    ],
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/orders/{id}/shipments', {
        params: { path: { vendorId: params.vendorId, id: params.orderId } },
        headers: { 'Idempotency-Key': params.idempotencyKey },
        body: {
          warehouseId: params.warehouseId || undefined,
          carrier: params.carrier.trim(),
          trackingNumber: params.trackingNumber.trim(),
          trackingUrl: params.trackingUrl?.trim() || undefined,
          notes: params.notes?.trim() || undefined,
        },
      }),
    result: { orderId: params.orderId },
  });
}
