import type { ProductImageItem, VariantAttributes } from '@/features/catalog/types';

export interface CartInventoryLevel {
  readonly onHand: number;
  readonly reserved: number;
  readonly warehouseId: string;
}

export interface CartVendorInfo {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status: string;
  readonly flatShippingFee: string | number;
  readonly logoUrl?: string | null;
}

export interface CartItemData {
  readonly id: string;
  readonly cartId: string;
  readonly productVariantId: string;
  readonly quantity: number;
  readonly priceAtAdd: string | number;
  readonly variant: {
    readonly id: string;
    readonly productId: string;
    readonly sku: string;
    readonly price: string | number;
    readonly compareAtPrice?: string | number | null;
    readonly stock: number;
    readonly trackInventory?: boolean;
    readonly attributes: VariantAttributes;
    readonly images: readonly ProductImageItem[];
    readonly inventoryLevels?: readonly CartInventoryLevel[];
    readonly product: {
      readonly id: string;
      readonly title: string;
      readonly status: string;
      readonly vendorId: string;
      readonly vendor: CartVendorInfo;
      readonly images: readonly ProductImageItem[];
    };
  };
}

export interface CartData {
  readonly id: string;
  readonly userId: string | null;
  readonly guestId: string | null;
  readonly items: readonly CartItemData[];
}

export function getCartItemAvailableStock(item: CartItemData): number {
  const { variant } = item;
  if (variant.trackInventory === false) {
    return 999;
  }
  if (variant.inventoryLevels && variant.inventoryLevels.length > 0) {
    return variant.inventoryLevels.reduce(
      (max, level) => Math.max(max, Math.max(0, level.onHand - level.reserved)),
      0
    );
  }
  return Math.max(0, variant.stock);
}
