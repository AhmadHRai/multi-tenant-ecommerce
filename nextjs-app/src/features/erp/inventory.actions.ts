'use server';

import { executeVendorMutation } from '@/features/erp/action-helpers';
import type { ActionResult } from '@/shared/http/result';

export type StockMovementReasonValue =
  | 'purchase_reserve'
  | 'order_ship'
  | 'order_cancel_release'
  | 'return_restock'
  | 'po_receive'
  | 'transfer_out'
  | 'transfer_in'
  | 'cycle_count'
  | 'damaged'
  | 'lost'
  | 'found'
  | 'correction';

export async function adjustStockAction(params: {
  readonly vendorId: string;
  readonly variantId: string;
  readonly warehouseId?: string;
  readonly delta?: number;
  readonly cycleCountTarget?: number;
  readonly reason?: StockMovementReasonValue;
  readonly note?: string;
  readonly reorderPoint?: number;
  readonly reorderQty?: number;
  readonly idempotencyKey: string;
}): Promise<ActionResult<{ readonly variantId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to adjust stock.',
    catchMessage: 'Unable to adjust stock. Please try again.',
    revalidatePaths: [
      '/dashboard/inventory',
      '/dashboard/inventory/movements',
      '/dashboard',
    ],
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/inventory/adjust', {
        params: { path: { vendorId: params.vendorId } },
        headers: { 'Idempotency-Key': params.idempotencyKey },
        body: {
          variantId: params.variantId,
          warehouseId: params.warehouseId || undefined,
          delta: params.delta,
          cycleCountTarget: params.cycleCountTarget,
          reason: params.reason,
          note: params.note?.trim() || undefined,
          reorderPoint: params.reorderPoint,
          reorderQty: params.reorderQty,
        },
      }),
    result: { variantId: params.variantId },
  });
}
