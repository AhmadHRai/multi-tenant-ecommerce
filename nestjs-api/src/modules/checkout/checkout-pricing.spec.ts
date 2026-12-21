import { CouponType, Prisma } from '@prisma/client';
import {
  calculateCouponDiscount,
  calculateVendorOrderTotals,
  calculateVendorSubtotal,
} from './checkout-pricing';

describe('checkout-pricing', () => {
  it('computes vendor subtotal with exact Decimal rounding', () => {
    const subtotal = calculateVendorSubtotal([
      { unitPrice: '19.99', quantity: 2 },
      { unitPrice: '0.335', quantity: 1 },
    ]);
    expect(subtotal.toFixed(2)).toBe('40.32');
  });

  it('computes percentage coupon discount with half-up rounding', () => {
    const discount = calculateCouponDiscount(
      { type: CouponType.percentage, value: '15' },
      new Prisma.Decimal('33.33'),
    );
    expect(discount.toFixed(2)).toBe('5.00');
  });

  it('caps fixed coupon discount at vendor subtotal', () => {
    const discount = calculateCouponDiscount(
      { type: CouponType.fixed, value: '50.00' },
      new Prisma.Decimal('20.00'),
    );
    expect(discount.toFixed(2)).toBe('20.00');
  });

  it('waives flat shipping fee when all items have freeShipping', () => {
    const totals = calculateVendorOrderTotals({
      subtotal: new Prisma.Decimal('100.00'),
      flatShippingFee: '12.50',
      allFreeShipping: true,
      discountAmount: new Prisma.Decimal('10.00'),
    });
    expect(totals.shippingFee.toFixed(2)).toBe('0.00');
    expect(totals.total.toFixed(2)).toBe('90.00');
  });

  it('includes shipping fee and clamps total at zero', () => {
    const totals = calculateVendorOrderTotals({
      subtotal: new Prisma.Decimal('10.00'),
      flatShippingFee: '5.00',
      allFreeShipping: false,
      discountAmount: new Prisma.Decimal('25.00'),
    });
    expect(totals.shippingFee.toFixed(2)).toBe('5.00');
    expect(totals.total.toFixed(2)).toBe('0.00');
  });
});
