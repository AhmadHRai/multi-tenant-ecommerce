import {
  TENANT_SCOPED_MODELS,
  TenantIsolationError,
  assertValidVendorId,
  scopeTenantOperationArgs,
} from './tenant-prisma';

describe('tenant-prisma scoping', () => {
  const VENDOR_A = 'vendor-a-id';
  const VENDOR_B = 'vendor-b-id';

  it('rejects empty or whitespace vendorId', () => {
    expect(() => assertValidVendorId('')).toThrow(TenantIsolationError);
    expect(() => assertValidVendorId('   ')).toThrow(TenantIsolationError);
    expect(assertValidVendorId(VENDOR_A)).toBe(VENDOR_A);
  });

  it('includes all 13 strict tenant-owned models', () => {
    const expected = [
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
    ];
    for (const model of expected) {
      expect(TENANT_SCOPED_MODELS.has(model)).toBe(true);
    }
    expect(TENANT_SCOPED_MODELS.has('User')).toBe(false);
    expect(TENANT_SCOPED_MODELS.has('Category')).toBe(false);
  });

  it('leaves non-tenant models untouched', () => {
    const args = { where: { id: 'cat-1' } };
    expect(
      scopeTenantOperationArgs('Category', 'findUnique', args, VENDOR_A),
    ).toBe(args);
  });

  it('scopes findMany / findFirst / count / updateMany / deleteMany with AND vendorId', () => {
    expect(
      scopeTenantOperationArgs('Product', 'findMany', undefined, VENDOR_A),
    ).toEqual({
      where: { vendorId: VENDOR_A },
    });

    expect(
      scopeTenantOperationArgs(
        'Product',
        'findMany',
        { where: { OR: [{ status: 'draft' }, { status: 'published' }] } },
        VENDOR_A,
      ),
    ).toEqual({
      where: {
        AND: [
          { OR: [{ status: 'draft' }, { status: 'published' }] },
          { vendorId: VENDOR_A },
        ],
      },
    });
  });

  it('scopes findUnique / findUniqueOrThrow / update / delete top-level without breaking compound keys', () => {
    expect(
      scopeTenantOperationArgs(
        'Coupon',
        'findUnique',
        { where: { vendorId_code: { vendorId: VENDOR_A, code: 'SAVE10' } } },
        VENDOR_A,
      ),
    ).toEqual({
      where: {
        vendorId_code: { vendorId: VENDOR_A, code: 'SAVE10' },
        vendorId: VENDOR_A,
      },
    });

    expect(
      scopeTenantOperationArgs(
        'InventoryLevel',
        'findUnique',
        {
          where: {
            variantId_warehouseId: { variantId: 'var-1', warehouseId: 'wh-1' },
          },
        },
        VENDOR_A,
      ),
    ).toEqual({
      where: {
        variantId_warehouseId: { variantId: 'var-1', warehouseId: 'wh-1' },
        vendorId: VENDOR_A,
      },
    });

    expect(
      scopeTenantOperationArgs(
        'Product',
        'delete',
        { where: { id: 'prod-1' } },
        VENDOR_A,
      ),
    ).toEqual({
      where: { id: 'prod-1', vendorId: VENDOR_A },
    });
  });

  it('throws TenantIsolationError on conflicting vendorId in where, compound key, OR branch, or negated filter', () => {
    expect(() =>
      scopeTenantOperationArgs(
        'Product',
        'findMany',
        { where: { vendorId: VENDOR_B } },
        VENDOR_A,
      ),
    ).toThrow(TenantIsolationError);

    expect(() =>
      scopeTenantOperationArgs(
        'Coupon',
        'findUnique',
        { where: { vendorId_code: { vendorId: VENDOR_B, code: 'SAVE10' } } },
        VENDOR_A,
      ),
    ).toThrow(TenantIsolationError);

    expect(() =>
      scopeTenantOperationArgs(
        'Order',
        'findMany',
        { where: { OR: [{ vendorId: VENDOR_A }, { vendorId: VENDOR_B }] } },
        VENDOR_A,
      ),
    ).toThrow(TenantIsolationError);

    expect(() =>
      scopeTenantOperationArgs(
        'Product',
        'findMany',
        { where: { vendorId: { not: VENDOR_A } } },
        VENDOR_A,
      ),
    ).toThrow(TenantIsolationError);
  });

  it('stamps vendorId on create and createMany and rejects cross-tenant create data', () => {
    expect(
      scopeTenantOperationArgs(
        'Warehouse',
        'create',
        { data: { name: 'Main', code: 'MAIN' } },
        VENDOR_A,
      ),
    ).toEqual({
      data: { name: 'Main', code: 'MAIN', vendorId: VENDOR_A },
    });

    expect(
      scopeTenantOperationArgs(
        'InventoryLevel',
        'createMany',
        {
          data: [
            { variantId: 'v1', warehouseId: 'w1' },
            { variantId: 'v2', warehouseId: 'w1', vendorId: VENDOR_A },
          ],
        },
        VENDOR_A,
      ),
    ).toEqual({
      data: [
        { variantId: 'v1', warehouseId: 'w1', vendorId: VENDOR_A },
        { variantId: 'v2', warehouseId: 'w1', vendorId: VENDOR_A },
      ],
    });

    expect(() =>
      scopeTenantOperationArgs(
        'Warehouse',
        'create',
        { data: { name: 'Evil', code: 'EVIL', vendorId: VENDOR_B } },
        VENDOR_A,
      ),
    ).toThrow(TenantIsolationError);
  });

  it('blocks mutating vendorId in update / updateMany / upsert', () => {
    expect(() =>
      scopeTenantOperationArgs(
        'Product',
        'update',
        { where: { id: 'p1' }, data: { vendorId: VENDOR_B } },
        VENDOR_A,
      ),
    ).toThrow(TenantIsolationError);

    expect(() =>
      scopeTenantOperationArgs(
        'Product',
        'updateMany',
        { where: { id: 'p1' }, data: { vendorId: { set: VENDOR_B } } },
        VENDOR_A,
      ),
    ).toThrow(TenantIsolationError);

    expect(
      scopeTenantOperationArgs(
        'InventoryLevel',
        'upsert',
        {
          where: {
            variantId_warehouseId: { variantId: 'v1', warehouseId: 'w1' },
          },
          create: { variantId: 'v1', warehouseId: 'w1', onHand: 5 },
          update: { onHand: 10 },
        },
        VENDOR_A,
      ),
    ).toEqual({
      where: {
        variantId_warehouseId: { variantId: 'v1', warehouseId: 'w1' },
        vendorId: VENDOR_A,
      },
      create: {
        variantId: 'v1',
        warehouseId: 'w1',
        onHand: 5,
        vendorId: VENDOR_A,
      },
      update: { onHand: 10 },
    });
  });
});
