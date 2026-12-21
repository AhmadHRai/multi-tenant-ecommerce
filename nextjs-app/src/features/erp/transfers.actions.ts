'use server';

import { executeVendorMutation } from '@/features/erp/action-helpers';
import type { ActionResult } from '@/shared/http/result';

const TRANSFER_PATHS = ['/dashboard/inventory/transfers'] as const;
const TRANSFER_MOVEMENT_PATHS = [
  '/dashboard/inventory/transfers',
  '/dashboard/inventory',
  '/dashboard/inventory/movements',
] as const;

export async function createStockTransferAction(params: {
  readonly vendorId: string;
  readonly fromWarehouseId: string;
  readonly toWarehouseId: string;
  readonly notes?: string;
  readonly items: readonly {
    readonly variantId: string;
    readonly quantity: number;
  }[];
}): Promise<ActionResult<{ readonly created: true }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to create transfer.',
    revalidatePaths: TRANSFER_PATHS,
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/transfers', {
        params: { path: { vendorId: params.vendorId } },
        body: {
          fromWarehouseId: params.fromWarehouseId,
          toWarehouseId: params.toWarehouseId,
          notes: params.notes?.trim() || undefined,
          items: params.items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        },
      }),
    result: { created: true },
  });
}

export async function dispatchStockTransferAction(params: {
  readonly vendorId: string;
  readonly transferId: string;
  readonly idempotencyKey: string;
}): Promise<ActionResult<{ readonly transferId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to dispatch transfer.',
    revalidatePaths: TRANSFER_MOVEMENT_PATHS,
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/transfers/{id}/dispatch', {
        params: { path: { vendorId: params.vendorId, id: params.transferId } },
        headers: { 'Idempotency-Key': params.idempotencyKey },
      }),
    result: { transferId: params.transferId },
  });
}

export async function completeStockTransferAction(params: {
  readonly vendorId: string;
  readonly transferId: string;
  readonly idempotencyKey: string;
}): Promise<ActionResult<{ readonly transferId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to complete transfer.',
    revalidatePaths: TRANSFER_MOVEMENT_PATHS,
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/transfers/{id}/complete', {
        params: { path: { vendorId: params.vendorId, id: params.transferId } },
        headers: { 'Idempotency-Key': params.idempotencyKey },
      }),
    result: { transferId: params.transferId },
  });
}

export async function cancelStockTransferAction(params: {
  readonly vendorId: string;
  readonly transferId: string;
}): Promise<ActionResult<{ readonly transferId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to cancel transfer.',
    revalidatePaths: TRANSFER_PATHS,
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/transfers/{id}/cancel', {
        params: { path: { vendorId: params.vendorId, id: params.transferId } },
      }),
    result: { transferId: params.transferId },
  });
}
