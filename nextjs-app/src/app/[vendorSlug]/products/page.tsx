import { Suspense } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { fetchCategoryTree, searchCatalog } from '@/features/catalog/api';
import {
  CATALOG_SORT_OPTIONS,
  type CatalogSortOption,
} from '@/features/catalog/search-params';
import { CatalogView } from '@/features/catalog/views/catalog-view';
import { fetchVendorBySlug } from '@/features/storefront/vendor/api';
import {
  buildVendorHref,
  resolveVendorBasePath,
} from '@/features/storefront/vendor/utils';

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
  readonly params: Promise<{ readonly vendorSlug: string }>;
}): Promise<Metadata> {
  const { vendorSlug } = await params;
  const vendor = await fetchVendorBySlug(vendorSlug);
  return {
    title: vendor ? `All Products` : 'Products',
  };
}

export default async function VendorProductsPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly vendorSlug: string }>;
  readonly searchParams: Promise<RawSearchParams>;
}) {
  const [{ vendorSlug }, query] = await Promise.all([params, searchParams]);
  const vendor = await fetchVendorBySlug(vendorSlug);

  if (!vendor || vendor.status !== 'active') {
    notFound();
  }

  const q = firstString(query.q);
  const category = firstString(query.category);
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
  const page = Math.max(
    1,
    Math.floor(parseOptionalNumber(firstString(query.page)) ?? 1)
  );
  const attributes = extractAttributes(query);

  const [searchResult, categories, headersList] = await Promise.all([
    searchCatalog({
      q,
      category,
      vendorId: vendor.id,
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
    headers(),
  ]);
  const basePath = resolveVendorBasePath(
    vendorSlug,
    headersList.get('host'),
    process.env.NEXT_PUBLIC_ROOT_DOMAIN
  );

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground">
          Loading products...
        </div>
      }
    >
      <CatalogView
        title={q ? `Results for "${q}"` : `All Products`}
        description={`Browse the full catalog from ${vendor.name}.`}
        searchResult={searchResult}
        categories={categories}
        vendors={[]}
        activeAttributes={attributes}
        lockedVendorId={vendor.id}
        productHrefBase={buildVendorHref(basePath, '/product')}
      />
    </Suspense>
  );
}
