import { describe, expect, it } from 'vitest';

import type { CartItemData } from '@/features/cart/types';
import {
  computeCartTotalsSummary,
  getCartCheckoutBlockers,
  groupCartItemsByVendor,
  hasPriceChanged,
  type AppliedCoupon,
} from '@/features/cart/utils';

function makeCartItem(overrides: {
  id: string;
  vendorId: string;
  vendorName: string;
  vendorStatus?: string;
  flatShippingFee?: number;
  price?: number;
  priceAtAdd?: number;
  quantity?: number;
  stock?: number;
}): CartItemData {
  return {
    id: overrides.id,
    cartId: 'cart-1',
    productVariantId: `var-${overrides.id}`,
    quantity: overrides.quantity ?? 1,
    priceAtAdd: overrides.priceAtAdd ?? overrides.price ?? 25,
    variant: {
      id: `var-${overrides.id}`,
      productId: `prod-${overrides.id}`,
      sku: `SKU-${overrides.id}`,
      price: overrides.price ?? 25,
      compareAtPrice: null,
      stock: overrides.stock ?? 10,
      trackInventory: true,
      attributes: { Size: 'M' },
      images: [],
      product: {
        id: `prod-${overrides.id}`,
        title: `Product ${overrides.id}`,
        status: 'published',
        vendorId: overrides.vendorId,
        vendor: {
          id: overrides.vendorId,
          name: overrides.vendorName,
          slug: overrides.vendorId,
          status: overrides.vendorStatus ?? 'active',
          flatShippingFee: overrides.flatShippingFee ?? 5,
        },
        images: [],
      },
    },
  };
}

describe('Cart multi-vendor utilities', () => {
  it('groups items by vendor and computes per-vendor and grand totals with coupons', () => {
    const items = [
      makeCartItem({ id: '1', vendorId: 'v1', vendorName: 'Alpha', price: 20, quantity: 2, flatShippingFee: 5 }),
      makeCartItem({ id: '2', vendorId: 'v1', vendorName: 'Alpha', price: 10, quantity: 1, flatShippingFee: 5 }),
      makeCartItem({ id: '3', vendorId: 'v2', vendorName: 'Beta', price: 40, quantity: 1, flatShippingFee: 8 }),
    ];

    const coupons: Record<string, AppliedCoupon> = {
      v1: {
        id: 'c1',
        vendorId: 'v1',
        code: 'SAVE10',
        type: 'percentage',
        value: 10,
        discountAmount: 5,
      },
    };

    const groups = groupCartItemsByVendor(items, coupons);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.subtotal).toBe(50);
    expect(groups[0]?.discountAmount).toBe(5);
    expect(groups[0]?.shippingFee).toBe(5);
    expect(groups[0]?.total).toBe(50);
    expect(groups[1]?.subtotal).toBe(40);
    expect(groups[1]?.total).toBe(48);

    const summary = computeCartTotalsSummary(groups);
    expect(summary.subtotal).toBe(90);
    expect(summary.shippingTotal).toBe(13);
    expect(summary.discountTotal).toBe(5);
    expect(summary.grandTotal).toBe(98);
    expect(summary.itemCount).toBe(4);
  });

  it('detects priceAtAdd delta', () => {
    const unchanged = makeCartItem({ id: '1', vendorId: 'v1', vendorName: 'Alpha', price: 25, priceAtAdd: 25 });
    const changed = makeCartItem({ id: '2', vendorId: 'v1', vendorName: 'Alpha', price: 30, priceAtAdd: 25 });
    expect(hasPriceChanged(unchanged)).toBe(false);
    expect(hasPriceChanged(changed)).toBe(true);
  });

  it('blocks checkout for suspended vendors, out-of-stock, and stock-exceeding items', () => {
    const items = [
      makeCartItem({ id: '1', vendorId: 'v1', vendorName: 'Suspended Co', vendorStatus: 'suspended', stock: 5, quantity: 1 }),
      makeCartItem({ id: '2', vendorId: 'v2', vendorName: 'Active Co', stock: 0, quantity: 1 }),
      makeCartItem({ id: '3', vendorId: 'v2', vendorName: 'Active Co', stock: 2, quantity: 4 }),
    ];

    const blockers = getCartCheckoutBlockers(items);
    expect(blockers.map((b) => b.type)).toEqual([
      'vendor_inactive',
      'out_of_stock',
      'exceeds_stock',
    ]);
  });
});
