import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Canonical set of strict tenant-owned Prisma models that carry a non-nullable
 * `vendorId` column and MUST be scoped to a single vendor on every merchant
 * read/write operation.
 *
 * Child tables without a `vendorId` column (`ProductImage`, `OrderItem`,
 * `OrderStatusHistory`, `PurchaseOrderItem`, `StockTransferItem`,
 * `ShipmentEvent`) are NOT in this set; every merchant read/write on those
 * child tables MUST first verify or lock the parent record via
 * `prisma.forVendor(vendorId)` within the same transaction.
 */
export const TENANT_SCOPED_MODELS: ReadonlySet<string> = new Set([
  'Product',
  'ProductVariant',
  'Order',
  'Coupon',
  'StoreSection',
  'Warehouse',
  'InventoryLevel',
  'StockMovement',
  'Supplier',
  'PurchaseOrder',
  'StockTransfer',
  'Shipment',
  'VendorMember',
]);

const VENDOR_COMPOUND_UNIQUE_KEYS: ReadonlySet<string> = new Set([
  'id_vendorId',
  'vendorId_code',
  'vendorId_sku',
  'vendorId_poNumber',
  'userId_vendorId',
]);

const READ_AND_BULK_FILTER_OPS: ReadonlySet<string> = new Set([
  'findMany',
  'findFirst',
  'findFirstOrThrow',
  'count',
  'aggregate',
  'groupBy',
  'updateMany',
  'deleteMany',
]);

const UNIQUE_FILTER_OPS: ReadonlySet<string> = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'update',
  'delete',
]);

export class TenantIsolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TenantIsolationError';
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function assertValidVendorId(vendorId: string): string {
  if (typeof vendorId !== 'string' || vendorId.trim().length === 0) {
    throw new TenantIsolationError(
      'Tenant-scoped Prisma client requires a non-empty vendorId',
    );
  }
  return vendorId;
}

function assertVendorIdValueMatches(
  value: unknown,
  expectedVendorId: string,
  context: string,
): void {
  if (value === undefined) return;
  if (typeof value === 'string') {
    if (value !== expectedVendorId) {
      throw new TenantIsolationError(
        `Cross-tenant vendorId mismatch in ${context}: expected "${expectedVendorId}", received "${value}"`,
      );
    }
    return;
  }
  if (isPlainRecord(value)) {
    if (typeof value.equals === 'string' && value.equals !== expectedVendorId) {
      throw new TenantIsolationError(
        `Cross-tenant vendorId.equals mismatch in ${context}: expected "${expectedVendorId}", received "${value.equals}"`,
      );
    }
    if (typeof value.set === 'string' && value.set !== expectedVendorId) {
      throw new TenantIsolationError(
        `Cross-tenant vendorId.set mutation blocked in ${context}: expected "${expectedVendorId}", received "${value.set}"`,
      );
    }
    if (Array.isArray(value.in)) {
      const invalid = value.in.some((item) => item !== expectedVendorId);
      if (invalid) {
        throw new TenantIsolationError(
          `Cross-tenant vendorId.in filter blocked in ${context}`,
        );
      }
    }
    if (value.not !== undefined || value.notIn !== undefined) {
      throw new TenantIsolationError(
        `Negated vendorId filter is forbidden in ${context}`,
      );
    }
  }
}

export function assertNoConflictingVendorId(
  where: unknown,
  vendorId: string,
  context: string,
): void {
  if (!isPlainRecord(where)) return;

  if ('vendorId' in where) {
    assertVendorIdValueMatches(where.vendorId, vendorId, context);
  }

  for (const compoundKey of VENDOR_COMPOUND_UNIQUE_KEYS) {
    const compoundVal = where[compoundKey];
    if (isPlainRecord(compoundVal) && 'vendorId' in compoundVal) {
      assertVendorIdValueMatches(
        compoundVal.vendorId,
        vendorId,
        `${context}.${compoundKey}`,
      );
    }
  }

  for (const logicalKey of ['AND', 'OR', 'NOT'] as const) {
    const branch = where[logicalKey];
    if (Array.isArray(branch)) {
      for (const item of branch) {
        assertNoConflictingVendorId(item, vendorId, `${context}.${logicalKey}`);
      }
    } else if (isPlainRecord(branch)) {
      assertNoConflictingVendorId(branch, vendorId, `${context}.${logicalKey}`);
    }
  }
}

export function scopeFilterWhere(
  where: unknown,
  vendorId: string,
  context: string,
): Record<string, unknown> {
  if (where === undefined) {
    return { vendorId };
  }
  if (!isPlainRecord(where)) {
    throw new TenantIsolationError(`Invalid where clause in ${context}`);
  }
  assertNoConflictingVendorId(where, vendorId, context);
  return {
    AND: [where, { vendorId }],
  };
}

export function scopeUniqueWhere(
  where: unknown,
  vendorId: string,
  context: string,
): Record<string, unknown> {
  if (!isPlainRecord(where)) {
    throw new TenantIsolationError(`Invalid unique where clause in ${context}`);
  }
  assertNoConflictingVendorId(where, vendorId, context);
  return {
    ...where,
    vendorId,
  };
}

export function stampCreateData(
  data: unknown,
  vendorId: string,
  context: string,
): unknown {
  if (Array.isArray(data)) {
    return data.map((row, idx) =>
      stampCreateData(row, vendorId, `${context}[${idx}]`),
    );
  }
  if (!isPlainRecord(data)) {
    throw new TenantIsolationError(`Invalid create data in ${context}`);
  }
  if ('vendorId' in data) {
    assertVendorIdValueMatches(data.vendorId, vendorId, context);
  }
  if ('vendor' in data && isPlainRecord(data.vendor)) {
    const connect = data.vendor.connect;
    if (isPlainRecord(connect) && typeof connect.id === 'string') {
      assertVendorIdValueMatches(connect.id, vendorId, `${context}.vendor`);
    }
    return data;
  }
  return {
    ...data,
    vendorId,
  };
}

export function guardUpdateData(
  data: unknown,
  vendorId: string,
  context: string,
): void {
  if (!isPlainRecord(data)) return;
  if ('vendorId' in data) {
    assertVendorIdValueMatches(data.vendorId, vendorId, context);
  }
  if ('vendor' in data && isPlainRecord(data.vendor)) {
    const connect = data.vendor.connect;
    if (isPlainRecord(connect) && typeof connect.id === 'string') {
      assertVendorIdValueMatches(connect.id, vendorId, `${context}.vendor`);
    }
  }
}

export function scopeTenantOperationArgs(
  model: string,
  operation: string,
  args: unknown,
  vendorId: string,
): unknown {
  if (!TENANT_SCOPED_MODELS.has(model)) {
    return args;
  }

  const context = `${model}.${operation}`;
  const argRecord: Record<string, unknown> = isPlainRecord(args)
    ? { ...args }
    : {};

  if (READ_AND_BULK_FILTER_OPS.has(operation)) {
    if (operation === 'updateMany' && 'data' in argRecord) {
      guardUpdateData(argRecord.data, vendorId, `${context}.data`);
    }
    argRecord.where = scopeFilterWhere(
      argRecord.where,
      vendorId,
      `${context}.where`,
    );
    return argRecord;
  }

  if (UNIQUE_FILTER_OPS.has(operation)) {
    if (operation === 'update' && 'data' in argRecord) {
      guardUpdateData(argRecord.data, vendorId, `${context}.data`);
    }
    argRecord.where = scopeUniqueWhere(
      argRecord.where,
      vendorId,
      `${context}.where`,
    );
    return argRecord;
  }

  if (
    operation === 'create' ||
    operation === 'createMany' ||
    operation === 'createManyAndReturn'
  ) {
    argRecord.data = stampCreateData(
      argRecord.data,
      vendorId,
      `${context}.data`,
    );
    return argRecord;
  }

  if (operation === 'upsert') {
    argRecord.where = scopeUniqueWhere(
      argRecord.where,
      vendorId,
      `${context}.where`,
    );
    argRecord.create = stampCreateData(
      argRecord.create,
      vendorId,
      `${context}.create`,
    );
    guardUpdateData(argRecord.update, vendorId, `${context}.update`);
    return argRecord;
  }

  return args;
}

export function createTenantScopedClient(
  client: PrismaClient,
  vendorId: string,
) {
  const scopedVendorId = assertValidVendorId(vendorId);
  return client.$extends({
    name: 'tenant-isolation',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !TENANT_SCOPED_MODELS.has(model)) {
            return query(args);
          }
          const scopedArgs = scopeTenantOperationArgs(
            model,
            operation,
            args,
            scopedVendorId,
          );
          return query(scopedArgs as typeof args);
        },
      },
    },
  });
}

export type TenantPrismaClient = ReturnType<typeof createTenantScopedClient>;

export type TenantTransactionClient = Parameters<
  Parameters<TenantPrismaClient['$transaction']>[0]
>[0];

export type PrismaDbClient =
  | PrismaClient
  | Prisma.TransactionClient
  | TenantPrismaClient
  | TenantTransactionClient;
