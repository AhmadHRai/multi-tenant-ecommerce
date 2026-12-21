export interface CategoryNode {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly parentId?: string | null;
  readonly children?: readonly CategoryNode[];
}

export interface VendorProductVariant {
  readonly id: string;
  readonly sku: string;
  readonly barcode?: string | null;
  readonly price: number | string;
  readonly compareAtPrice?: number | string | null;
  readonly costPrice?: number | string | null;
  readonly trackInventory?: boolean;
  readonly stock: number;
  readonly attributes?: Record<string, string> | null;
  readonly isDefault: boolean;
}

export interface VendorProductImage {
  readonly id: string;
  readonly url: string;
  readonly order: number;
  readonly variantId?: string | null;
}

export interface VendorProduct {
  readonly id: string;
  readonly vendorId: string;
  readonly categoryId: string;
  readonly title: string;
  readonly description: string;
  readonly specifications?: string | null;
  readonly basePrice?: number | string | null;
  readonly fastDelivery?: boolean;
  readonly freeShipping?: boolean;
  readonly status: 'draft' | 'published' | 'archived' | 'suspended' | string;
  readonly moderationReason?: string | null;
  readonly moderatedAt?: string | null;
  readonly avgRating?: number | null;
  readonly reviewCount?: number | null;
  readonly createdAt: string;
  readonly updatedAt?: string;
  readonly category?: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly parentId?: string | null;
  } | null;
  readonly variants: readonly VendorProductVariant[];
  readonly images: readonly VendorProductImage[];
}
