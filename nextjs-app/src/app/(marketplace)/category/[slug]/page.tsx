import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import {
  fetchActiveVendors,
  fetchCategoryBySlug,
  fetchCategoryTree,
  searchCatalog,
} from '@/features/catalog/api';
import {
  CATALOG_SORT_OPTIONS,
  type CatalogSortOption,
} from '@/features/catalog/search-params';
import { CatalogView } from '@/features/catalog/views/catalog-view';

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

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await fetchCategoryBySlug(slug);
  if (!category) {
    return { title: 'Category Not Found' };
  }
  return {
    title: category.name,
    description: `Browse ${category.name} products from verified vendors on MTEcom.`,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly slug: string }>;
  readonly searchParams: Promise<RawSearchParams>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const category = await fetchCategoryBySlug(slug);
  if (!category) {
    notFound();
  }

  const q = firstString(query.q);
  const vendorId = firstString(query.vendor);
  const minPrice = parseOptionalNumber(firstString(query.minPrice));
  const maxPrice = parseOptionalNumber(firstString(query.maxPrice));
  const rating = parseOptionalNumber(firstString(query.minRating));
  const inStock = firstString(query.inStock) === 'true';
  const rawSort = firstString(query.sort);
  const sort: CatalogSortOption = CATALOG_SORT_OPTIONS.includes(
    rawSort as CatalogSortOption
  )
    ? (rawSort as CatalogSortOption)
    : 'relevance';
  const page = Math.max(1, Math.floor(parseOptionalNumber(firstString(query.page)) ?? 1));
  const attributes = extractAttributes(query);

  const [searchResult, categories, vendors] = await Promise.all([
    searchCatalog({
      q,
      category: category.slug,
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
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground">Loading category...</div>}>
      <CatalogView
        title={category.name}
        description={`Explore products in ${category.name}${category.children.length > 0 ? ' and its subcategories' : ''}.`}
        searchResult={searchResult}
        categories={categories}
        vendors={vendors}
        activeAttributes={attributes}
        lockedCategorySlug={category.slug}
      />
    </Suspense>
  );
}
