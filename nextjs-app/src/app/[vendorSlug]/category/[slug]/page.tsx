import { Suspense } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import {
  fetchCategoryBySlug,
  fetchCategoryTree,
  searchCatalog,
} from '@/features/catalog/api';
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
  readonly params: Promise<{
    readonly vendorSlug: string;
    readonly slug: string;
  }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await fetchCategoryBySlug(slug);
  return {
    title: category ? category.name : 'Category',
  };
}

export default async function VendorCategoryPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{
    readonly vendorSlug: string;
    readonly slug: string;
  }>;
  readonly searchParams: Promise<RawSearchParams>;
}) {
  const [{ vendorSlug, slug }, query] = await Promise.all([
    params,
    searchParams,
  ]);

  const [vendor, category] = await Promise.all([
    fetchVendorBySlug(vendorSlug),
    fetchCategoryBySlug(slug),
  ]);

  if (!vendor || vendor.status !== 'active' || !category) {
    notFound();
  }

  const q = firstString(query.q);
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
      category: category.slug,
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
          Loading category...
        </div>
      }
    >
      <CatalogView
        title={category.name}
        description={`${category.name} products available at ${vendor.name}.`}
        searchResult={searchResult}
        categories={categories}
        vendors={[]}
        activeAttributes={attributes}
        lockedCategorySlug={category.slug}
        lockedVendorId={vendor.id}
        productHrefBase={buildVendorHref(basePath, '/product')}
      />
    </Suspense>
  );
}
