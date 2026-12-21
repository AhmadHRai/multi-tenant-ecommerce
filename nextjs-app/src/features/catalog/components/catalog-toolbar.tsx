'use client';

import type { ReactNode } from 'react';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';

import type { CatalogFilterChip } from '@/features/catalog/components/catalog-filters-sidebar';
import {
  CATALOG_SORT_OPTIONS,
  type CatalogSortOption,
} from '@/features/catalog/search-params';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { ScrollArea } from '@/shared/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shared/ui/sheet';

const SORT_LABELS: Record<CatalogSortOption, string> = {
  relevance: 'Relevance',
  newest: 'Newest',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
  rating: 'Top Rated',
};

interface CatalogToolbarProps {
  readonly title: string;
  readonly description?: string;
  readonly searchDraft: string;
  readonly onSearchChange: (value: string) => void;
  readonly onSearchSubmit: () => void;
  readonly sort: CatalogSortOption;
  readonly onSortChange: (sort: CatalogSortOption) => void;
  readonly viewMode: 'grid' | 'list';
  readonly onViewModeChange: (mode: 'grid' | 'list') => void;
  readonly mobileFiltersOpen: boolean;
  readonly onMobileFiltersOpenChange: (open: boolean) => void;
  readonly mobileFiltersContent: ReactNode;
  readonly activeChips: readonly CatalogFilterChip[];
  readonly onClearAllFilters: () => void;
  readonly visibleCount: number;
  readonly totalCount: number;
  readonly isPending: boolean;
}

export function CatalogToolbar({
  title,
  description,
  searchDraft,
  onSearchChange,
  onSearchSubmit,
  sort,
  onSortChange,
  viewMode,
  onViewModeChange,
  mobileFiltersOpen,
  onMobileFiltersOpenChange,
  mobileFiltersContent,
  activeChips,
  onClearAllFilters,
  visibleCount,
  totalCount,
  isPending,
}: CatalogToolbarProps) {
  return (
    <>
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h1>
          {description ? (
            <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>

        {/* Inline search + controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Filter keywords..."
              value={searchDraft}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onSearchSubmit();
                }
              }}
              aria-label="Filter results by keyword"
              className="h-9 pl-9 text-sm"
            />
          </div>

          <Select
            value={sort}
            onValueChange={(value) => {
              const nextSort = CATALOG_SORT_OPTIONS.includes(
                value as CatalogSortOption
              )
                ? (value as CatalogSortOption)
                : 'relevance';
              onSortChange(nextSort);
            }}
          >
            <SelectTrigger className="h-9 w-44 text-sm" aria-label="Sort products">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              {CATALOG_SORT_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {SORT_LABELS[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5">
            <Button
              type="button"
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon"
              onClick={() => onViewModeChange('grid')}
              aria-label="Grid view"
              className="size-8"
            >
              <LayoutGrid className="size-4" />
            </Button>
            <Button
              type="button"
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="icon"
              onClick={() => onViewModeChange('list')}
              aria-label="List view"
              className="size-8"
            >
              <List className="size-4" />
            </Button>
          </div>

          {/* Mobile filter drawer trigger */}
          <Sheet open={mobileFiltersOpen} onOpenChange={onMobileFiltersOpenChange}>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 lg:hidden">
                <SlidersHorizontal className="size-4" />
                Filters
                {activeChips.length > 0 ? (
                  <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[11px]">
                    {activeChips.length}
                  </Badge>
                ) : null}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 p-0">
              <SheetHeader className="border-b border-border px-5 py-4 text-left">
                <SheetTitle>Filter Products</SheetTitle>
              </SheetHeader>
              <ScrollArea className="h-[calc(100vh-4rem)] px-5 py-5">
                {mobileFiltersContent}
              </ScrollArea>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Active filter chips + count */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground tabular-nums">
          Showing <span className="font-semibold text-foreground">{visibleCount}</span>{' '}
          of <span className="font-semibold text-foreground">{totalCount}</span>{' '}
          {totalCount === 1 ? 'product' : 'products'}
          {isPending ? ' · Updating...' : ''}
        </p>

        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeChips.map((chip) => (
              <Badge
                key={chip.id}
                variant="secondary"
                className="gap-1 rounded-full py-1 pl-2.5 pr-1.5 text-xs font-medium"
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Remove ${chip.label}`}
                  className="rounded-full p-0.5 hover:bg-background/60"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearAllFilters}
              className="h-7 px-2 text-xs text-primary hover:text-primary"
            >
              Clear all
            </Button>
          </div>
        ) : null}
      </div>
    </>
  );
}
