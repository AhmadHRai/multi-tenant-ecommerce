import { Suspense } from 'react';
import type { Metadata } from 'next';

import {
  fetchActiveVendors,
  fetchCategoryTree,
  searchCatalog,
} from '@/features/catalog/api';
import {
  CATALOG_SORT_OPTIONS,
  type CatalogSortOption,
} from '@/features/catalog/search-params';
import { CatalogView } from '@/features/catalog/views/catalog-view';

export const metadata: Metadata = {
  title: 'Shop All Products',
  description:
    'Browse and filter products across all active vendors by category, price, rating, stock, and attributes.',
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstString(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

function parseOptionalNumber(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function extractAttributes(params: RawSearchParams): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const [key, raw] of Object.entries(params)) {
    if (key.startsWith('attr_')) {
      const value = firstString(raw);
      if (value) {
        attributes[key.slice('attr_'.length)] = value;
      }
    }
  }
  return attributes;
}

export default async function ProductsPage({
  searchParams,
}: {
  readonly searchParams: Promise<RawSearchParams>;
}) {
  const params = await searchParams;

  const q = firstString(params.q);
  const category = firstString(params.category);
  const vendorId = firstString(params.vendor);
  const minPrice = parseOptionalNumber(firstString(params.minPrice));
  const maxPrice = parseOptionalNumber(firstString(params.maxPrice));
  const rating = parseOptionalNumber(firstString(params.minRating));
  const inStock = firstString(params.inStock) === 'true';
  const rawSort = firstString(params.sort);
  const sort: CatalogSortOption = CATALOG_SORT_OPTIONS.includes(
    rawSort as CatalogSortOption
  )
    ? (rawSort as CatalogSortOption)
    : 'relevance';
  const page = Math.max(1, Math.floor(parseOptionalNumber(firstString(params.page)) ?? 1));
  const attributes = extractAttributes(params);

  const [searchResult, categories, vendors] = await Promise.all([
    searchCatalog({
      q,
      category,
      vendorId,
      minPrice,
      maxPrice,
      rating,
      inStock,
      sort,
      page,
      limit: 24,
      attributes,
    }),
    fetchCategoryTree(),
    fetchActiveVendors(),
  ]);

  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground">Loading catalog...</div>}>
      <CatalogView
        title={q ? `Results for "${q}"` : 'All Products'}
        description="Filter live inventory across every verified vendor in the marketplace."
        searchResult={searchResult}
        categories={categories}
        vendors={vendors}
        activeAttributes={attributes}
      />
    </Suspense>
  );
}
