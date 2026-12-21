export interface VendorCustomerSummary {
  readonly userId: string;
  readonly name?: string | null;
  readonly email: string;
  readonly orderCount: number;
  readonly totalSpent: number | string;
  readonly lastOrderAt?: string | null;
}

export interface CustomerOrderSummary {
  readonly id: string;
  readonly status: string;
  readonly total: number | string;
  readonly createdAt: string;
  readonly items?: readonly {
    readonly id: string;
    readonly quantity: number;
    readonly unitPriceAtPurchase: number | string;
    readonly sku?: string;
    readonly product?: { readonly id?: string; readonly title: string } | null;
  }[];
}
