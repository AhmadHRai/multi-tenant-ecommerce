import {
  getCartItemAvailableStock,
  type CartItemData,
  type CartVendorInfo,
} from '@/features/cart/types';
import { toDecimalNumber } from '@/shared/lib/format';

export interface AppliedCoupon {
  readonly id: string;
  readonly vendorId: string;
  readonly code: string;
  readonly type: 'percentage' | 'fixed';
  readonly value: number;
  readonly discountAmount: number;
}

export interface VendorCartGroup {
  readonly vendor: CartVendorInfo;
  readonly items: readonly CartItemData[];
  readonly subtotal: number;
  readonly shippingFee: number;
  readonly discountAmount: number;
  readonly total: number;
  readonly isVendorActive: boolean;
}

export interface CartBlocker {
  readonly type: 'out_of_stock' | 'exceeds_stock' | 'vendor_inactive' | 'product_unavailable';
  readonly itemId: string;
  readonly vendorId: string;
  readonly vendorName: string;
  readonly productTitle: string;
  readonly message: string;
}

export interface CartTotalsSummary {
  readonly subtotal: number;
  readonly shippingTotal: number;
  readonly discountTotal: number;
  readonly grandTotal: number;
  readonly itemCount: number;
}

export function hasPriceChanged(item: CartItemData): boolean {
  const current = toDecimalNumber(item.variant.price);
  const atAdd = toDecimalNumber(item.priceAtAdd);
  return Math.abs(current - atAdd) > 0.001;
}

export function computeCouponDiscount(
  coupon: Omit<AppliedCoupon, 'discountAmount'>,
  vendorSubtotal: number
): number {
  if (vendorSubtotal <= 0) return 0;
  const raw =
    coupon.type === 'percentage'
      ? (vendorSubtotal * coupon.value) / 100
      : coupon.value;
  return Math.min(vendorSubtotal, Math.round(raw * 100) / 100);
}

export function groupCartItemsByVendor(
  items: readonly CartItemData[],
  appliedCoupons: Readonly<Record<string, AppliedCoupon>> = {}
): readonly VendorCartGroup[] {
  const map = new Map<string, { vendor: CartVendorInfo; items: CartItemData[] }>();

  for (const item of items) {
    const vendor = item.variant.product.vendor;
    const existing = map.get(vendor.id);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(vendor.id, { vendor, items: [item] });
    }
  }

  return Array.from(map.values()).map(({ vendor, items: groupItems }) => {
    const subtotal =
      Math.round(
        groupItems.reduce(
          (sum, item) => sum + toDecimalNumber(item.variant.price) * item.quantity,
          0
        ) * 100
      ) / 100;
    const shippingFee =
      Math.round(toDecimalNumber(vendor.flatShippingFee) * 100) / 100;
    const coupon = appliedCoupons[vendor.id];
    const discountAmount = coupon
      ? computeCouponDiscount(coupon, subtotal)
      : 0;
    const total = Math.max(
      0,
      Math.round((subtotal + shippingFee - discountAmount) * 100) / 100
    );

    return {
      vendor,
      items: groupItems,
      subtotal,
      shippingFee,
      discountAmount,
      total,
      isVendorActive: vendor.status === 'active',
    };
  });
}

export function getCartCheckoutBlockers(
  items: readonly CartItemData[]
): readonly CartBlocker[] {
  const blockers: CartBlocker[] = [];

  for (const item of items) {
    const vendor = item.variant.product.vendor;
    const product = item.variant.product;
    const available = getCartItemAvailableStock(item);

    if (vendor.status !== 'active') {
      blockers.push({
        type: 'vendor_inactive',
        itemId: item.id,
        vendorId: vendor.id,
        vendorName: vendor.name,
        productTitle: product.title,
        message: `${vendor.name} is currently suspended or inactive. Remove their items to proceed.`,
      });
    } else if (product.status !== 'published') {
      blockers.push({
        type: 'product_unavailable',
        itemId: item.id,
        vendorId: vendor.id,
        vendorName: vendor.name,
        productTitle: product.title,
        message: `"${product.title}" is no longer available.`,
      });
    } else if (available <= 0) {
      blockers.push({
        type: 'out_of_stock',
        itemId: item.id,
        vendorId: vendor.id,
        vendorName: vendor.name,
        productTitle: product.title,
        message: `"${product.title}" is out of stock.`,
      });
    } else if (item.quantity > available) {
      blockers.push({
        type: 'exceeds_stock',
        itemId: item.id,
        vendorId: vendor.id,
        vendorName: vendor.name,
        productTitle: product.title,
        message: `Only ${available} left for "${product.title}" (you have ${item.quantity} in cart).`,
      });
    }
  }

  return blockers;
}

export function computeCartTotalsSummary(
  groups: readonly VendorCartGroup[]
): CartTotalsSummary {
  let subtotal = 0;
  let shippingTotal = 0;
  let discountTotal = 0;
  let grandTotal = 0;
  let itemCount = 0;

  for (const group of groups) {
    subtotal += group.subtotal;
    shippingTotal += group.shippingFee;
    discountTotal += group.discountAmount;
    grandTotal += group.total;
    for (const item of group.items) {
      itemCount += item.quantity;
    }
  }

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    shippingTotal: Math.round(shippingTotal * 100) / 100,
    discountTotal: Math.round(discountTotal * 100) / 100,
    grandTotal: Math.round(grandTotal * 100) / 100,
    itemCount,
  };
}
