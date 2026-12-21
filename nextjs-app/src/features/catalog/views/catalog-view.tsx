'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQueryStates } from 'nuqs';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';

import {
  CatalogFiltersSidebar,
  flattenCategories,
  type CatalogFilterChip,
  type CatalogFiltersSidebarProps,
} from '@/features/catalog/components/catalog-filters-sidebar';
import { CatalogToolbar } from '@/features/catalog/components/catalog-toolbar';
import { ProductCard } from '@/features/catalog/components/product-card';
import { catalogSearchParsers } from '@/features/catalog/search-params';
import type {
  CategoryNode,
  SearchResult,
  VendorSummary,
} from '@/features/catalog/types';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';

export interface CatalogViewProps {
  readonly title: string;
  readonly description?: string;
  readonly searchResult: SearchResult;
  readonly categories: readonly CategoryNode[];
  readonly vendors: readonly VendorSummary[];
  readonly activeAttributes: Readonly<Record<string, string>>;
  readonly lockedCategorySlug?: string;
  readonly lockedVendorId?: string;
  readonly productHrefBase?: string;
}

export function CatalogView({
  title,
  description,
  searchResult,
  categories,
  vendors,
  activeAttributes,
  lockedCategorySlug,
  lockedVendorId,
  productHrefBase = '/product',
}: CatalogViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const rawSearchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [queryState, setQueryState] = useQueryStates(catalogSearchParsers, {
    shallow: false,
    startTransition,
  });

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [prevQueryQ, setPrevQueryQ] = useState(queryState.q);
  const [searchDraft, setSearchDraft] = useState(queryState.q);
  if (queryState.q !== prevQueryQ) {
    setPrevQueryQ(queryState.q);
    setSearchDraft(queryState.q);
  }

  const [prevMinPrice, setPrevMinPrice] = useState(queryState.minPrice);
  const [minPriceDraft, setMinPriceDraft] = useState(
    queryState.minPrice !== null ? String(queryState.minPrice) : ''
  );
  if (queryState.minPrice !== prevMinPrice) {
    setPrevMinPrice(queryState.minPrice);
    setMinPriceDraft(
      queryState.minPrice !== null ? String(queryState.minPrice) : ''
    );
  }

  const [prevMaxPrice, setPrevMaxPrice] = useState(queryState.maxPrice);
  const [maxPriceDraft, setMaxPriceDraft] = useState(
    queryState.maxPrice !== null ? String(queryState.maxPrice) : ''
  );
  if (queryState.maxPrice !== prevMaxPrice) {
    setPrevMaxPrice(queryState.maxPrice);
    setMaxPriceDraft(
      queryState.maxPrice !== null ? String(queryState.maxPrice) : ''
    );
  }

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  function handleSearchChange(nextValue: string) {
    setSearchDraft(nextValue);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      void setQueryState({ q: nextValue, page: 1 });
    }, 300);
  }

  function handleSearchSubmit() {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    void setQueryState({ q: searchDraft, page: 1 });
  }

  const flatCategories = useMemo(() => flattenCategories(categories), [categories]);

  const totalPages = Math.max(1, Math.ceil(searchResult.total / searchResult.limit));
  const currentPage = Math.max(1, Math.min(queryState.page, totalPages));

  function updateAttributeFilter(attrKey: string, attrValue: string | null) {
    const next = new URLSearchParams(rawSearchParams.toString());
    const paramName = `attr_${attrKey}`;
    if (attrValue === null || next.get(paramName) === attrValue) {
      next.delete(paramName);
    } else {
      next.set(paramName, attrValue);
    }
    next.delete('page');
    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname);
    });
  }

  function clearAllFilters() {
    setMinPriceDraft('');
    setMaxPriceDraft('');
    const next = new URLSearchParams();
    if (queryState.sort !== 'relevance') {
      next.set('sort', queryState.sort);
    }
    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname);
    });
  }

  function applyPriceFilter() {
    const rawMin =
      minPriceDraft.trim() !== '' ? Number.parseFloat(minPriceDraft) : null;
    const rawMax =
      maxPriceDraft.trim() !== '' ? Number.parseFloat(maxPriceDraft) : null;

    const validMin =
      rawMin !== null && Number.isFinite(rawMin) && rawMin >= 0 ? rawMin : null;
    const validMax =
      rawMax !== null && Number.isFinite(rawMax) && rawMax >= 0 ? rawMax : null;

    if (validMin !== null && validMax !== null && validMin > validMax) {
      toast.error('Minimum price cannot exceed maximum price.');
      return;
    }

    void setQueryState({
      minPrice: validMin,
      maxPrice: validMax,
      page: 1,
    });
  }

  const activeChips: CatalogFilterChip[] = [];

  if (queryState.q) {
    activeChips.push({
      id: 'q',
      label: `Search: "${queryState.q}"`,
      onRemove: () => void setQueryState({ q: '', page: 1 }),
    });
  }
  if (!lockedCategorySlug && queryState.category) {
    const catName =
      flatCategories.find(
        (c) =>
          c.node.slug === queryState.category || c.node.id === queryState.category
      )?.node.name ?? queryState.category;
    activeChips.push({
      id: 'category',
      label: `Category: ${catName}`,
      onRemove: () => void setQueryState({ category: '', page: 1 }),
    });
  }
  if (!lockedVendorId && queryState.vendor) {
    const vendorName =
      vendors.find((v) => v.id === queryState.vendor)?.name ?? 'Vendor';
    activeChips.push({
      id: 'vendor',
      label: `Vendor: ${vendorName}`,
      onRemove: () => void setQueryState({ vendor: '', page: 1 }),
    });
  }
  if (queryState.minPrice !== null || queryState.maxPrice !== null) {
    const minLabel = queryState.minPrice !== null ? `$${queryState.minPrice}` : '$0';
    const maxLabel = queryState.maxPrice !== null ? `$${queryState.maxPrice}` : 'Any';
    activeChips.push({
      id: 'price',
      label: `Price: ${minLabel} – ${maxLabel}`,
      onRemove: () => {
        setMinPriceDraft('');
        setMaxPriceDraft('');
        void setQueryState({ minPrice: null, maxPrice: null, page: 1 });
      },
    });
  }
  if (queryState.minRating !== null) {
    activeChips.push({
      id: 'minRating',
      label: `${queryState.minRating}+ Stars`,
      onRemove: () => void setQueryState({ minRating: null, page: 1 }),
    });
  }
  if (queryState.inStock) {
    activeChips.push({
      id: 'inStock',
      label: 'In Stock Only',
      onRemove: () => void setQueryState({ inStock: false, page: 1 }),
    });
  }
  for (const [attrKey, attrVal] of Object.entries(activeAttributes)) {
    activeChips.push({
      id: `attr_${attrKey}`,
      label: `${attrKey}: ${attrVal}`,
      onRemove: () => updateAttributeFilter(attrKey, null),
    });
  }

  const sharedSidebarProps: Omit<CatalogFiltersSidebarProps, 'idPrefix'> = {
    inStock: queryState.inStock,
    onInStockChange: (checked) =>
      void setQueryState({ inStock: checked, page: 1 }),
    lockedCategorySlug,
    flatCategories,
    selectedCategory: queryState.category,
    categoryFacets: searchResult.facets.categories,
    onCategorySelect: (slug) => void setQueryState({ category: slug, page: 1 }),
    minPriceDraft,
    maxPriceDraft,
    onMinPriceDraftChange: setMinPriceDraft,
    onMaxPriceDraftChange: setMaxPriceDraft,
    onApplyPriceFilter: applyPriceFilter,
    minRating: queryState.minRating,
    onMinRatingChange: (rating) =>
      void setQueryState({ minRating: rating, page: 1 }),
    lockedVendorId,
    vendors,
    selectedVendor: queryState.vendor,
    vendorFacets: searchResult.facets.vendors,
    onVendorSelect: (vendorId) =>
      void setQueryState({ vendor: vendorId, page: 1 }),
    attributeFacets: searchResult.facets.attributes,
    activeAttributes,
    onAttributeToggle: (attrKey, val) => updateAttributeFilter(attrKey, val),
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <CatalogToolbar
        title={title}
        description={description}
        searchDraft={searchDraft}
        onSearchChange={handleSearchChange}
        onSearchSubmit={handleSearchSubmit}
        sort={queryState.sort}
        onSortChange={(nextSort) => void setQueryState({ sort: nextSort, page: 1 })}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        mobileFiltersOpen={mobileFiltersOpen}
        onMobileFiltersOpenChange={setMobileFiltersOpen}
        mobileFiltersContent={
          <CatalogFiltersSidebar idPrefix="mobile" {...sharedSidebarProps} />
        }
        activeChips={activeChips}
        onClearAllFilters={clearAllFilters}
        visibleCount={searchResult.products.length}
        totalCount={searchResult.total}
        isPending={isPending}
      />

      {/* Main layout: Sticky Desktop Sidebar + Product Grid */}
      <div className="mt-6 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block" aria-label="Catalog filters">
          <div className="sticky top-24 rounded-2xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Filters</h2>
              {activeChips.length > 0 ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Reset
                </button>
              ) : null}
            </div>
            <CatalogFiltersSidebar idPrefix="desktop" {...sharedSidebarProps} />
          </div>
        </aside>

        <div className={cn('space-y-8 transition-opacity', isPending && 'opacity-60')}>
          {searchResult.products.length === 0 ? (
            <EmptyState
              icon={<Search className="size-6" />}
              title="No matching products"
              description="Try adjusting your search keywords, price bounds, or active attribute filters."
              action={
                activeChips.length > 0 ? (
                  <Button type="button" variant="outline" onClick={clearAllFilters}>
                    Clear all filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div
              className={cn(
                viewMode === 'grid'
                  ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3'
                  : 'flex flex-col gap-4'
              )}
            >
              {searchResult.products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  viewMode={viewMode}
                  productHrefBase={productHrefBase}
                  hideVendorBadge={Boolean(lockedVendorId)}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 ? (
            <nav
              aria-label="Catalog pagination"
              className="flex items-center justify-between border-t border-border pt-6"
            >
              <p className="text-sm text-muted-foreground tabular-nums">
                Page {currentPage} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => void setQueryState({ page: currentPage - 1 })}
                >
                  <ChevronLeft className="size-4" />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => void setQueryState({ page: currentPage + 1 })}
                >
                  Next
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
}
