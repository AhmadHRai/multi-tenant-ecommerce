import { describe, expect, it } from 'vitest';

import {
  normalizeCustomerOrder,
  normalizeReorderQueueItem,
  normalizeSalesSeriesPoint,
  normalizeTopProductItem,
  normalizeVendorOrder,
  unwrapPaginated,
} from '@/features/erp/normalize';

describe('ERP API contract normalizers', () => {
  it('unwraps canonical NestJS { data, meta } paginated responses', () => {
    const result = unwrapPaginated<{ id: string }>({
      data: [{ id: 'a' }, { id: 'b' }],
      meta: { total: 42, page: 2, limit: 20, totalPages: 3 },
    });
    expect(result).toEqual({
      items: [{ id: 'a' }, { id: 'b' }],
      total: 42,
      page: 2,
      limit: 20,
      totalPages: 3,
    });
  });

  it('falls back to an empty page for legacy { items }, bare arrays, or malformed payloads', () => {
    const expected = {
      items: [],
      total: 0,
      page: 2,
      limit: 15,
      totalPages: 1,
    };

    expect(unwrapPaginated([{ id: 'legacy' }], 2, 15)).toEqual(expected);
    expect(
      unwrapPaginated({ items: [{ id: 'legacy' }], total: 1, page: 2, limit: 15 }, 2, 15)
    ).toEqual(expected);
    expect(unwrapPaginated(null, 2, 15)).toEqual(expected);
    expect(unwrapPaginated({ data: 'not-an-array' }, 2, 15)).toEqual(expected);
  });

  it('normalizes NestJS analytics sales-series bucket, top products, and reorder queue', () => {
    const point = normalizeSalesSeriesPoint({
      bucket: '2026-12-07T00:00:00.000Z',
      gmv: 500,
      netRevenue: 480,
      cogs: 200,
      grossProfit: 280,
      orderCount: 4,
    });
    expect(point.period).toBeTruthy();
    expect(point.grossProfit).toBe(280);

    const top = normalizeTopProductItem({
      productId: 'prod-1',
      title: 'iPhone 13 Pro',
      unitsSold: 3,
      revenue: 2997,
      cogs: 2160,
      grossProfit: 837,
    });
    expect(top.productId).toBe('prod-1');
    expect(top.productTitle).toBe('iPhone 13 Pro');
    expect(top.variantId).toBe('prod-1');

    const reorder = normalizeReorderQueueItem({
      id: 'lvl-1',
      variantId: 'var-1',
      warehouseId: 'wh-1',
      onHand: 3,
      reserved: 1,
      available: 2,
      incoming: 0,
      reorderPoint: 5,
      reorderQty: 20,
      warehouse: { id: 'wh-1', code: 'MAIN', name: 'Main Warehouse' },
      variant: {
        id: 'var-1',
        sku: 'IPHONE13-256-PURPLE',
        costPrice: '790.00',
        product: { id: 'prod-3', title: 'iPhone 13 Pro' },
      },
    });
    expect(reorder.productId).toBe('prod-3');
    expect(reorder.productTitle).toBe('iPhone 13 Pro');
    expect(reorder.sku).toBe('IPHONE13-256-PURPLE');
    expect(reorder.warehouseCode).toBe('MAIN');
    expect(reorder.costPrice).toBe(790);
  });

  it('normalizes NestJS order user, shippingAddressSnapshot, nested variant.product, and statusHistory', () => {
    const order = normalizeVendorOrder({
      id: 'ord-1',
      status: 'confirmed',
      subtotal: '99.00',
      total: '103.99',
      createdAt: '2026-12-07T10:00:00.000Z',
      user: { id: 'usr-1', name: 'Alice', email: 'alice@example.com' },
      shippingAddressSnapshot: {
        fullName: 'Alice Smith',
        line1: '100 Main St',
        city: 'Chicago',
        country: 'US',
      },
      items: [
        {
          id: 'item-1',
          quantity: 2,
          unitPriceAtPurchase: '49.50',
          unitCostAtPurchase: '20.00',
          variant: {
            id: 'var-1',
            sku: 'SKU-1',
            product: { id: 'prod-1', title: 'Oxford Shirt' },
          },
        },
      ],
      statusHistory: [
        {
          id: 'hist-1',
          status: 'confirmed',
          changedAt: '2026-12-07T10:01:00.000Z',
        },
      ],
    });

    expect(order.buyer?.email).toBe('alice@example.com');
    expect(order.shippingAddress?.city).toBe('Chicago');
    expect(order.items?.[0]?.product?.title).toBe('Oxford Shirt');
    expect(order.items?.[0]?.product?.id).toBe('prod-1');
    expect(order.statusHistory?.[0]?.toStatus).toBe('confirmed');
    expect(order.statusHistory?.[0]?.createdAt).toBe('2026-12-07T10:01:00.000Z');
  });

  it('normalizes customer order items from nested variant.product', () => {
    const order = normalizeCustomerOrder({
      id: 'ord-2',
      status: 'delivered',
      total: '50.00',
      createdAt: '2026-12-07T10:00:00.000Z',
      items: [
        {
          id: 'oi-1',
          quantity: 1,
          unitPriceAtPurchase: '50.00',
          variant: {
            id: 'var-9',
            sku: 'TSHIRT-M-BLACK',
            product: { id: 'prod-9', title: 'Classic T-Shirt' },
          },
        },
      ],
    });

    expect(order.items?.[0]?.product?.id).toBe('prod-9');
    expect(order.items?.[0]?.product?.title).toBe('Classic T-Shirt');
    expect(order.items?.[0]?.sku).toBe('TSHIRT-M-BLACK');
  });
});
