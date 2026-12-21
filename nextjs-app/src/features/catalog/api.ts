import 'server-only';

import { cache } from 'react';
import { createServerApiClient } from '@/shared/api/client';
import type { operations } from '@/shared/api/openapi';
import {
  unwrapPaginatedEnvelope,
  unwrapPaginatedList,
} from '@/shared/http/paged';
import type {
  CategoryDetail,
  CategoryNode,
  ProductItem,
  ProductReviewItem,
  ReviewAggregates,
  ReviewEligibility,
  SearchResult,
  VendorSummary,
  WishlistEntry,
} from '@/features/catalog/types';
import type { CartData } from '@/features/cart/types';

export interface CatalogSearchParams {
  readonly q?: string;
  readonly category?: string;
  readonly categoryId?: string;
  readonly vendorId?: string;
  readonly minPrice?: number;
  readonly maxPrice?: number;
  readonly rating?: number;
  readonly inStock?: boolean;
  readonly collection?: 'featured' | 'hot_deals' | 'new_arrivals';
  readonly sort?: 'relevance' | 'price_asc' | 'price_desc' | 'newest' | 'rating';
  readonly page?: number;
  readonly limit?: number;
  readonly attributes?: Readonly<Record<string, string>>;
}

function asArray<T>(value: unknown): readonly T[] {
  return Array.isArray(value) ? (value as readonly T[]) : [];
}

export const fetchCategoryTree = cache(async (): Promise<readonly CategoryNode[]> => {
  try {
    const client = await createServerApiClient({ skipCookies: true });
    const { data, error } = await client.GET('/v1/categories');
    if (error || !data) return [];
    return asArray<CategoryNode>(data);
  } catch {
    return [];
  }
});

export const fetchCategoryBySlug = cache(
  async (slug: string): Promise<CategoryDetail | null> => {
    try {
      const client = await createServerApiClient({ skipCookies: true });
      const { data, error } = await client.GET('/v1/categories/{slug}', {
        params: { path: { slug } },
      });
      if (error || !data) return null;
      return data as unknown as CategoryDetail;
    } catch {
      return null;
    }
  }
);

export const fetchActiveVendors = cache(async (): Promise<readonly VendorSummary[]> => {
  try {
    const client = await createServerApiClient({ skipCookies: true });
    const { data, error } = await client.GET('/v1/vendors', {
      params: { query: { limit: 100 } },
    });
    if (error || !data) return [];
    return unwrapPaginatedList<VendorSummary>(data);
  } catch {
    return [];
  }
});

export const fetchPublicProducts = cache(async (): Promise<readonly ProductItem[]> => {
  try {
    const client = await createServerApiClient({ skipCookies: true });
    const { data, error } = await client.GET('/v1/products', {
      params: { query: { limit: 100 } },
    });
    if (error || !data) return [];
    return unwrapPaginatedList<ProductItem>(data);
  } catch {
    return [];
  }
});

export const fetchPublicProductById = cache(
  async (id: string): Promise<ProductItem | null> => {
    try {
      const client = await createServerApiClient({ skipCookies: true });
      const { data, error } = await client.GET('/v1/products/{id}', {
        params: { path: { id } },
      });
      if (error || !data) return null;
      return data as unknown as ProductItem;
    } catch {
      return null;
    }
  }
);

const EMPTY_SEARCH_RESULT: SearchResult = {
  products: [],
  total: 0,
  page: 1,
  limit: 24,
  facets: { categories: {}, vendors: {}, attributes: {} },
};

type SearchQueryParams = NonNullable<
  operations['SearchController_search_v1']['parameters']['query']
>;

export async function searchCatalog(
  params: CatalogSearchParams
): Promise<SearchResult> {
  try {
    const client = await createServerApiClient({ skipCookies: true });
    const query: SearchQueryParams = {
      q: params.q || undefined,
      category: params.category || undefined,
      categoryId: params.categoryId || undefined,
      vendorId: params.vendorId || undefined,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      rating: params.rating,
      inStock: params.inStock ? true : undefined,
      collection: params.collection || undefined,
      sort: params.sort || undefined,
      page: params.page ?? 1,
      limit: params.limit ?? 24,
    };

    const attrEntries = Object.entries(params.attributes ?? {}).filter(
      ([, value]) => Boolean(value)
    );

    const { data, error } = await client.GET('/v1/search', {
      params: { query },
      ...(attrEntries.length > 0
        ? {
            querySerializer: (q) => {
              const searchParams = new URLSearchParams();
              for (const [key, value] of Object.entries(q)) {
                if (value !== undefined) {
                  searchParams.set(key, String(value));
                }
              }
              for (const [key, value] of attrEntries) {
                searchParams.set(`attr_${key}`, value);
              }
              return searchParams.toString();
            },
          }
        : {}),
    });
    if (error || !data) return EMPTY_SEARCH_RESULT;
    const raw = data as unknown as {
      data?: unknown;
      products?: unknown;
      meta?: { total?: number; page?: number; limit?: number };
      total?: number;
      page?: number;
      limit?: number;
      facets?: SearchResult['facets'];
    };
    const paged = unwrapPaginatedEnvelope<ProductItem>(
      raw.data !== undefined ? raw : { data: raw.products ?? [], meta: { total: raw.total, page: raw.page, limit: raw.limit } },
      params.page ?? 1,
      params.limit ?? 24
    );
    return {
      products: paged.data,
      total: paged.meta.total,
      page: paged.meta.page,
      limit: paged.meta.limit,
      facets: raw.facets ?? EMPTY_SEARCH_RESULT.facets,
    };
  } catch {
    return EMPTY_SEARCH_RESULT;
  }
}

export const fetchProductReviews = cache(
  async (productId: string): Promise<readonly ProductReviewItem[]> => {
    try {
      const client = await createServerApiClient({ skipCookies: true });
      const { data, error } = await client.GET('/v1/reviews/products/{productId}', {
        params: { path: { productId }, query: { limit: 100 } },
      });
      if (error || !data) return [];
      return unwrapPaginatedList<ProductReviewItem>(data);
    } catch {
      return [];
    }
  }
);

export const fetchProductReviewAggregates = cache(
  async (productId: string): Promise<ReviewAggregates> => {
    const fallback: ReviewAggregates = {
      averageRating: 0,
      totalCount: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    };
    try {
      const client = await createServerApiClient({ skipCookies: true });
      const { data, error } = await client.GET(
        '/v1/reviews/products/{productId}/aggregates',
        { params: { path: { productId } } }
      );
      if (error || !data) return fallback;
      return data as unknown as ReviewAggregates;
    } catch {
      return fallback;
    }
  }
);

export async function fetchReviewEligibility(
  productId: string
): Promise<ReviewEligibility> {
  try {
    const client = await createServerApiClient();
    const { data, error } = await client.GET(
      '/v1/reviews/products/{productId}/eligibility',
      { params: { path: { productId } } }
    );
    if (error || !data) return { isEligible: false };
    return data as unknown as ReviewEligibility;
  } catch {
    return { isEligible: false };
  }
}

export async function fetchServerCart(): Promise<CartData | null> {
  try {
    const client = await createServerApiClient();
    const { data, error } = await client.GET('/v1/cart');
    if (error || !data) return null;
    return data as unknown as CartData;
  } catch {
    return null;
  }
}

export async function fetchServerWishlist(): Promise<readonly WishlistEntry[]> {
  try {
    const client = await createServerApiClient();
    const { data, error } = await client.GET('/v1/wishlist', {
      params: { query: { limit: 100 } },
    });
    if (error || !data) return [];
    return unwrapPaginatedList<WishlistEntry>(data);
  } catch {
    return [];
  }
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  try {
    const client = await createServerApiClient();
    const { data, error } = await client.GET('/v1/notifications/unread-count');
    if (error || !data) return 0;
    if (typeof data === 'number') return data;
    if (typeof data === 'object' && data !== null && 'count' in data) {
      const count = (data as { count?: unknown }).count;
      return typeof count === 'number' ? count : 0;
    }
    return 0;
  } catch {
    return 0;
  }
}

export async function fetchHasVendorAccess(): Promise<boolean> {
  try {
    const client = await createServerApiClient();
    const { data, error } = await client.GET('/v1/vendors/me');
    if (error || !Array.isArray(data)) return false;
    return data.some((entry: unknown) => {
      if (typeof entry !== 'object' || entry === null) return false;
      const record = entry as {
        status?: unknown;
        vendor?: { status?: unknown } | null;
      };
      return (
        record.status === 'active' &&
        typeof record.vendor === 'object' &&
        record.vendor !== null &&
        record.vendor.status === 'active'
      );
    });
  } catch {
    return false;
  }
}
