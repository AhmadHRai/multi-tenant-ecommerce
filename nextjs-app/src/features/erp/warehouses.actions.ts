'use server';

import { executeVendorMutation } from '@/features/erp/action-helpers';
import type { ActionResult } from '@/shared/http/result';

const WAREHOUSE_PATHS = [
  '/dashboard/inventory/warehouses',
  '/dashboard/inventory',
] as const;

export async function createWarehouseAction(params: {
  readonly vendorId: string;
  readonly name: string;
  readonly code: string;
  readonly city?: string;
  readonly country?: string;
  readonly isDefault?: boolean;
}): Promise<ActionResult<{ readonly code: string }>> {
  const normalizedCode = params.code.trim().toUpperCase();
  const address: Record<string, string> = {};
  if (params.city?.trim()) address.city = params.city.trim();
  if (params.country?.trim()) address.country = params.country.trim();

  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to create warehouse.',
    revalidatePaths: WAREHOUSE_PATHS,
    execute: (client) =>
      client.POST('/v1/vendors/{vendorId}/warehouses', {
        params: { path: { vendorId: params.vendorId } },
        body: {
          name: params.name.trim(),
          code: normalizedCode,
          address: Object.keys(address).length > 0 ? address : undefined,
          isDefault: params.isDefault,
        },
      }),
    result: { code: normalizedCode },
  });
}

export async function updateWarehouseAction(params: {
  readonly vendorId: string;
  readonly warehouseId: string;
  readonly name?: string;
  readonly code?: string;
  readonly isDefault?: boolean;
  readonly isActive?: boolean;
}): Promise<ActionResult<{ readonly warehouseId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to update warehouse.',
    revalidatePaths: WAREHOUSE_PATHS,
    execute: (client) =>
      client.PATCH('/v1/vendors/{vendorId}/warehouses/{warehouseId}', {
        params: {
          path: { vendorId: params.vendorId, warehouseId: params.warehouseId },
        },
        body: {
          name: params.name?.trim(),
          code: params.code?.trim().toUpperCase(),
          isDefault: params.isDefault,
          isActive: params.isActive,
        },
      }),
    result: { warehouseId: params.warehouseId },
  });
}

export async function deleteWarehouseAction(params: {
  readonly vendorId: string;
  readonly warehouseId: string;
}): Promise<ActionResult<{ readonly warehouseId: string }>> {
  return executeVendorMutation({
    vendorId: params.vendorId,
    permission: 'inventory:write',
    errorMessage: 'Unable to delete warehouse.',
    revalidatePaths: WAREHOUSE_PATHS,
    execute: (client) =>
      client.DELETE('/v1/vendors/{vendorId}/warehouses/{warehouseId}', {
        params: {
          path: { vendorId: params.vendorId, warehouseId: params.warehouseId },
        },
      }),
    result: { warehouseId: params.warehouseId },
  });
}
