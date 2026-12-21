export interface NotificationItem {
  readonly id: string;
  readonly userId: string;
  readonly type: string;
  readonly message: string;
  readonly link?: string | null;
  readonly readAt?: string | null;
  readonly createdAt: string;
}

export interface OrderVendorSummary {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly logoUrl?: string | null;
}

export interface BuyerOrderItem {
  readonly id: string;
  readonly productVariantId: string;
  readonly quantity: number;
  readonly unitPriceAtPurchase: string | number;
  readonly productVariant?: {
    readonly id: string;
    readonly sku?: string | null;
    readonly attributes?: Record<string, unknown> | null;
    readonly images?: readonly { readonly url: string }[];
    readonly product?: {
      readonly id: string;
      readonly title: string;
      readonly images?: readonly { readonly url: string }[];
    };
  };
}

export interface BuyerOrderStatusHistory {
  readonly id: string;
  readonly status: string;
  readonly note?: string | null;
  readonly changedAt?: string;
  readonly createdAt?: string;
}

export interface BuyerShipment {
  readonly id: string;
  readonly carrier: string;
  readonly trackingNumber: string;
  readonly status?: string | null;
  readonly shippedAt?: string | null;
  readonly deliveredAt?: string | null;
  readonly createdAt?: string;
}

export interface BuyerShippingAddressSnapshot {
  readonly label?: string | null;
  readonly fullName?: string | null;
  readonly phone?: string | null;
  readonly line1?: string | null;
  readonly line2?: string | null;
  readonly city?: string | null;
  readonly state?: string | null;
  readonly postalCode?: string | null;
  readonly country?: string | null;
}

export interface BuyerOrderListItem {
  readonly id: string;
  readonly checkoutSessionId?: string | null;
  readonly vendorId: string;
  readonly userId: string;
  readonly status: string;
  readonly paymentStatus: string;
  readonly subtotal: string | number;
  readonly shippingFee: string | number;
  readonly discountAmount: string | number;
  readonly total: string | number;
  readonly createdAt: string;
  readonly vendor?: OrderVendorSummary | null;
  readonly items?: readonly BuyerOrderItem[];
}

export interface BuyerOrderDetail extends BuyerOrderListItem {
  readonly shippingAddressSnapshot?: BuyerShippingAddressSnapshot | null;
  readonly shippingAddress?: BuyerShippingAddressSnapshot | null;
  readonly shippingFullName?: string | null;
  readonly shippingPhone?: string | null;
  readonly shippingLine1?: string | null;
  readonly shippingLine2?: string | null;
  readonly shippingCity?: string | null;
  readonly shippingState?: string | null;
  readonly shippingPostalCode?: string | null;
  readonly shippingCountry?: string | null;
  readonly statusHistory?: readonly BuyerOrderStatusHistory[];
  readonly shipments?: readonly BuyerShipment[];
}

export interface BuyerReviewItem {
  readonly id: string;
  readonly productId: string;
  readonly userId: string;
  readonly rating: number;
  readonly title?: string | null;
  readonly body: string;
  readonly status: string;
  readonly isVerifiedPurchase?: boolean;
  readonly createdAt: string;
  readonly product?: {
    readonly id: string;
    readonly title: string;
    readonly images?: readonly { readonly url: string }[];
  } | null;
}

export interface MyVendorMembership {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description?: string | null;
  readonly status: 'pending' | 'active' | 'suspended' | 'deleted' | string;
  readonly suspensionReason?: string | null;
  readonly role?: string | null;
  readonly flatShippingFee?: string | number | null;
  readonly createdAt?: string;
}
