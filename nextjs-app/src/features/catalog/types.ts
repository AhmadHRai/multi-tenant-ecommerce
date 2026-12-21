export interface CategoryNode {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly parentId: string | null;
  readonly children: readonly CategoryNode[];
}

export interface CategoryDetail {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly parentId: string | null;
  readonly children: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly parentId: string | null;
  }>;
}

export interface VendorSummary {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description?: string | null;
  readonly logoUrl?: string | null;
  readonly bannerUrl?: string | null;
  readonly status?: string;
  readonly flatShippingFee?: string | number | null;
}

export interface ProductImageItem {
  readonly id: string;
  readonly productId: string;
  readonly variantId: string | null;
  readonly url: string;
  readonly order: number;
}

export type VariantAttributes = Readonly<Record<string, string | number | boolean>>;

export interface ProductVariantItem {
  readonly id: string;
  readonly productId: string;
  readonly sku: string;
  readonly price: string | number;
  readonly compareAtPrice?: string | number | null;
  readonly stock: number;
  readonly trackInventory?: boolean;
  readonly attributes: VariantAttributes;
  readonly isDefault: boolean;
}

export interface ProductItem {
  readonly id: string;
  readonly vendorId: string;
  readonly categoryId: string | null;
  readonly title: string;
  readonly description: string;
  readonly status: string;
  readonly basePrice: string | number;
  readonly fastDelivery?: boolean;
  readonly freeShipping?: boolean;
  readonly avgRating: number;
  readonly reviewCount: number;
  readonly createdAt: string;
  readonly vendor?: {
    readonly id?: string;
    readonly name: string;
    readonly slug: string;
    readonly logoUrl?: string | null;
  } | null;
  readonly category?: {
    readonly id?: string;
    readonly name: string;
    readonly slug: string;
  } | null;
  readonly variants: readonly ProductVariantItem[];
  readonly images: readonly ProductImageItem[];
}

export interface SearchFacets {
  readonly categories: Readonly<Record<string, number>>;
  readonly vendors: Readonly<Record<string, number>>;
  readonly attributes: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

export interface SearchResult {
  readonly products: readonly ProductItem[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly facets: SearchFacets;
}

export interface ReviewAuthor {
  readonly id: string;
  readonly name: string;
}

export interface ProductReviewItem {
  readonly id: string;
  readonly productId: string;
  readonly userId: string;
  readonly orderItemId: string;
  readonly rating: number;
  readonly title: string | null;
  readonly body: string | null;
  readonly photos: readonly string[];
  readonly isVerifiedPurchase: boolean;
  readonly status: string;
  readonly createdAt: string;
  readonly user?: ReviewAuthor | null;
}

export interface ReviewAggregates {
  readonly averageRating: number;
  readonly totalCount: number;
  readonly distribution: Readonly<Record<1 | 2 | 3 | 4 | 5, number>>;
}

export interface ReviewEligibility {
  readonly isEligible: boolean;
  readonly orderItemId?: string;
  readonly existingReview?: ProductReviewItem | null;
}

export interface WishlistEntry {
  readonly id: string;
  readonly userId: string;
  readonly productVariantId: string;
  readonly createdAt: string;
  readonly variant: {
    readonly id: string;
    readonly sku: string;
    readonly price: string | number;
    readonly compareAtPrice?: string | number | null;
    readonly stock: number;
    readonly trackInventory?: boolean;
    readonly attributes: VariantAttributes;
    readonly images: readonly ProductImageItem[];
    readonly product: {
      readonly id: string;
      readonly title: string;
      readonly status?: string;
      readonly basePrice: string | number;
      readonly avgRating: number;
      readonly reviewCount: number;
      readonly vendor?: {
        readonly id: string;
        readonly name: string;
        readonly slug: string;
        readonly status?: string;
      } | null;
      readonly images: readonly ProductImageItem[];
    };
  };
}
