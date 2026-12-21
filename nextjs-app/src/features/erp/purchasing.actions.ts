'use server';

import { executeVendorMutation } from '@/features/erp/action-helpers';
import type { ActionResult } from '@/shared/http/result';

const SUPPLIER_PATHS = ['/dashboard/inventory/suppliers'] as const;

const PO_PATHS = [
  '/dashboard/inventory/purchase-orders',
  '/dashboard/inventory',
] as const;

export async function createSupplierAction(params: {
  readonly vendorId: string;
  readonly name: string;
  readonly contactName?: string;
  readonly email?: string;
  readonly phone?: string;
  readonly address?: string;
  readonly leadTimeDays?: number;
  readonly paymentTerms?: string;
}): Promise<ActionResult<{ readonly name: string }>> {
  const cleanName = params.name.trim();
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to create supplier.',
    revalidatePaths: SUPPLIER_PATHS,
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/suppliers', {
        params: { path: { vendorId: params.vendorId } },
        body: {
          name: cleanName,
          contactName: params.contactName?.trim() || undefined,
          email: params.email?.trim() || undefined,
          phone: params.phone?.trim() || undefined,
          address: params.address?.trim() || undefined,
          leadTimeDays: params.leadTimeDays,
          paymentTerms: params.paymentTerms?.trim() || undefined,
        },
      }),
    result: { name: cleanName },
  });
}

export async function updateSupplierAction(params: {
  readonly vendorId: string;
  readonly supplierId: string;
  readonly name?: string;
  readonly contactName?: string;
  readonly email?: string;
  readonly phone?: string;
  readonly address?: string;
  readonly leadTimeDays?: number;
  readonly paymentTerms?: string;
  readonly isActive?: boolean;
}): Promise<ActionResult<{ readonly supplierId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to update supplier.',
    revalidatePaths: SUPPLIER_PATHS,
    execute: (client) =>
      client.PATCH('/v1/vendors/{vendorId}/suppliers/{supplierId}', {
        params: {
          path: { vendorId: params.vendorId, supplierId: params.supplierId },
        },
        body: {
          name: params.name?.trim(),
          contactName: params.contactName?.trim() || undefined,
          email: params.email?.trim() || undefined,
          phone: params.phone?.trim() || undefined,
          address: params.address?.trim() || undefined,
          leadTimeDays: params.leadTimeDays,
          paymentTerms: params.paymentTerms?.trim() || undefined,
          isActive: params.isActive,
        },
      }),
    result: { supplierId: params.supplierId },
  });
}

export async function deleteSupplierAction(params: {
  readonly vendorId: string;
  readonly supplierId: string;
}): Promise<ActionResult<{ readonly supplierId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to delete supplier.',
    revalidatePaths: SUPPLIER_PATHS,
    execute: (client) =>
      client.DELETE('/v1/vendors/{vendorId}/suppliers/{supplierId}', {
        params: {
          path: { vendorId: params.vendorId, supplierId: params.supplierId },
        },
      }),
    result: { supplierId: params.supplierId },
  });
}

export async function createPurchaseOrderAction(params: {
  readonly vendorId: string;
  readonly supplierId: string;
  readonly warehouseId: string;
  readonly expectedAt?: string;
  readonly notes?: string;
  readonly items: readonly {
    readonly variantId: string;
    readonly quantityOrdered: number;
    readonly unitCost: number;
  }[];
}): Promise<ActionResult<{ readonly created: true }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to create purchase order.',
    revalidatePaths: PO_PATHS,
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/purchase-orders', {
        params: { path: { vendorId: params.vendorId } },
        body: {
          supplierId: params.supplierId,
          warehouseId: params.warehouseId,
          expectedAt: params.expectedAt || undefined,
          notes: params.notes?.trim() || undefined,
          items: params.items.map((item) => ({
            variantId: item.variantId,
            quantityOrdered: item.quantityOrdered,
            unitCost: item.unitCost,
          })),
        },
      }),
    result: { created: true },
  });
}

export async function markPurchaseOrderOrderedAction(params: {
  readonly vendorId: string;
  readonly poId: string;
}): Promise<ActionResult<{ readonly poId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to mark purchase order as ordered.',
    revalidatePaths: PO_PATHS,
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/purchase-orders/{id}/order', {
        params: { path: { vendorId: params.vendorId, id: params.poId } },
      }),
    result: { poId: params.poId },
  });
}

export async function receivePurchaseOrderAction(params: {
  readonly vendorId: string;
  readonly poId: string;
  readonly items: readonly {
    readonly purchaseOrderItemId: string;
    readonly quantityReceived: number;
  }[];
  readonly note?: string;
  readonly idempotencyKey: string;
}): Promise<ActionResult<{ readonly poId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to receive goods.',
    revalidatePaths: [
      ...PO_PATHS,
      '/dashboard/inventory/movements',
      '/dashboard',
    ],
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/purchase-orders/{id}/receive', {
        params: { path: { vendorId: params.vendorId, id: params.poId } },
        headers: { 'Idempotency-Key': params.idempotencyKey },
        body: {
          items: params.items.map((item) => ({
            purchaseOrderItemId: item.purchaseOrderItemId,
            quantityReceived: item.quantityReceived,
          })),
          note: params.note?.trim() || undefined,
        },
      }),
    result: { poId: params.poId },
  });
}

export async function cancelPurchaseOrderAction(params: {
  readonly vendorId: string;
  readonly poId: string;
}): Promise<ActionResult<{ readonly poId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to cancel purchase order.',
    revalidatePaths: PO_PATHS,
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/purchase-orders/{id}/cancel', {
        params: { path: { vendorId: params.vendorId, id: params.poId } },
      }),
    result: { poId: params.poId },
  });
}
