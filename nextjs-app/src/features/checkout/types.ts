export interface AddressItem {
  readonly id: string;
  readonly userId: string;
  readonly label: string;
  readonly fullName: string;
  readonly phone: string;
  readonly line1: string;
  readonly line2?: string | null;
  readonly city: string;
  readonly state: string;
  readonly postalCode: string;
  readonly country: string;
  readonly isDefault: boolean;
  readonly createdAt?: string;
}

export interface CreateAddressInput {
  readonly label: string;
  readonly fullName: string;
  readonly phone: string;
  readonly line1: string;
  readonly line2?: string;
  readonly city: string;
  readonly state: string;
  readonly postalCode: string;
  readonly country: string;
  readonly isDefault?: boolean;
}

export interface CheckoutOrderSummary {
  readonly id: string;
  readonly checkoutSessionId: string;
  readonly vendorId: string;
  readonly userId: string;
  readonly status: string;
  readonly paymentStatus: string;
  readonly subtotal: string | number;
  readonly shippingFee: string | number;
  readonly discountAmount: string | number;
  readonly total: string | number;
  readonly createdAt: string;
  readonly vendor?: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
  };
}

export interface PlaceOrderResponse {
  readonly checkoutSessionId: string;
  readonly orders: readonly CheckoutOrderSummary[];
}
