import { CouponType, Prisma } from '@prisma/client';

const ZERO = new Prisma.Decimal(0);
const HUNDRED = new Prisma.Decimal(100);

export interface PricedLineItem {
  readonly unitPrice: Prisma.Decimal.Value;
  readonly quantity: number;
}

export interface CouponDiscountSpec {
  readonly type: CouponType;
  readonly value: Prisma.Decimal.Value;
}

export interface VendorOrderTotals {
  readonly subtotal: Prisma.Decimal;
  readonly shippingFee: Prisma.Decimal;
  readonly discountAmount: Prisma.Decimal;
  readonly total: Prisma.Decimal;
}

export function calculateVendorSubtotal(
  items: readonly PricedLineItem[],
): Prisma.Decimal {
  let subtotal = ZERO;
  for (const item of items) {
    subtotal = subtotal.plus(
      new Prisma.Decimal(item.unitPrice).mul(item.quantity),
    );
  }
  return subtotal.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function calculateCouponDiscount(
  coupon: CouponDiscountSpec,
  vendorSubtotal: Prisma.Decimal,
): Prisma.Decimal {
  const rawDiscount =
    coupon.type === CouponType.percentage
      ? vendorSubtotal.mul(coupon.value).div(HUNDRED)
      : new Prisma.Decimal(coupon.value);
  return Prisma.Decimal.min(rawDiscount, vendorSubtotal).toDecimalPlaces(
    2,
    Prisma.Decimal.ROUND_HALF_UP,
  );
}

export function calculateVendorOrderTotals(input: {
  readonly subtotal: Prisma.Decimal;
  readonly flatShippingFee: Prisma.Decimal.Value;
  readonly allFreeShipping: boolean;
  readonly discountAmount?: Prisma.Decimal;
}): VendorOrderTotals {
  const shippingFee = input.allFreeShipping
    ? ZERO
    : new Prisma.Decimal(input.flatShippingFee);
  const discountAmount = input.discountAmount ?? ZERO;
  const rawTotal = input.subtotal.plus(shippingFee).minus(discountAmount);
  const total = Prisma.Decimal.max(rawTotal, ZERO).toDecimalPlaces(
    2,
    Prisma.Decimal.ROUND_HALF_UP,
  );

  return {
    subtotal: input.subtotal,
    shippingFee,
    discountAmount,
    total,
  };
}
