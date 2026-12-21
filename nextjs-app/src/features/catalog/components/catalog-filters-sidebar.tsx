'use client';

import { Star } from 'lucide-react';

import type { CategoryNode, VendorSummary } from '@/features/catalog/types';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Separator } from '@/shared/ui/separator';

export interface CatalogFilterChip {
  readonly id: string;
  readonly label: string;
  readonly onRemove: () => void;
}

export interface FlatCategoryNode {
  readonly node: CategoryNode;
  readonly depth: number;
}

const RATING_OPTIONS = [4, 3, 2, 1] as const;

export function flattenCategories(
  nodes: readonly CategoryNode[],
  depth = 0
): readonly FlatCategoryNode[] {
  const result: FlatCategoryNode[] = [];
  for (const node of nodes) {
    result.push({ node, depth });
    if (node.children.length > 0) {
      result.push(...flattenCategories(node.children, depth + 1));
    }
  }
  return result;
}

export interface CatalogFiltersSidebarProps {
  readonly idPrefix: 'desktop' | 'mobile';
  readonly inStock: boolean;
  readonly onInStockChange: (checked: boolean) => void;
  readonly lockedCategorySlug?: string;
  readonly flatCategories: readonly FlatCategoryNode[];
  readonly selectedCategory: string;
  readonly categoryFacets: Readonly<Record<string, number>>;
  readonly onCategorySelect: (slug: string) => void;
  readonly minPriceDraft: string;
  readonly maxPriceDraft: string;
  readonly onMinPriceDraftChange: (value: string) => void;
  readonly onMaxPriceDraftChange: (value: string) => void;
  readonly onApplyPriceFilter: () => void;
  readonly minRating: number | null;
  readonly onMinRatingChange: (rating: number | null) => void;
  readonly lockedVendorId?: string;
  readonly vendors: readonly VendorSummary[];
  readonly selectedVendor: string;
  readonly vendorFacets: Readonly<Record<string, number>>;
  readonly onVendorSelect: (vendorId: string) => void;
  readonly attributeFacets: Readonly<Record<string, Readonly<Record<string, number>>>>;
  readonly activeAttributes: Readonly<Record<string, string>>;
  readonly onAttributeToggle: (attrKey: string, attrValue: string) => void;
}

export function CatalogFiltersSidebar({
  idPrefix,
  inStock,
  onInStockChange,
  lockedCategorySlug,
  flatCategories,
  selectedCategory,
  categoryFacets,
  onCategorySelect,
  minPriceDraft,
  maxPriceDraft,
  onMinPriceDraftChange,
  onMaxPriceDraftChange,
  onApplyPriceFilter,
  minRating,
  onMinRatingChange,
  lockedVendorId,
  vendors,
  selectedVendor,
  vendorFacets,
  onVendorSelect,
  attributeFacets,
  activeAttributes,
  onAttributeToggle,
}: CatalogFiltersSidebarProps) {
  const inStockId = `${idPrefix}-filter-in-stock`;
  const minPriceId = `${idPrefix}-min-price`;
  const maxPriceId = `${idPrefix}-max-price`;
  const attributeFacetEntries = Object.entries(attributeFacets);

  return (
    <div className="space-y-6">
      {/* In stock toggle */}
      <div className="flex items-center space-x-2.5">
        <Checkbox
          id={inStockId}
          checked={inStock}
          onCheckedChange={(checked) => onInStockChange(checked === true)}
        />
        <Label
          htmlFor={inStockId}
          className="cursor-pointer text-sm font-medium text-foreground"
        >
          In stock only
        </Label>
      </div>

      <Separator />

      {/* Categories */}
      {!lockedCategorySlug && flatCategories.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">Category</h3>
          <div className="space-y-1">
            {flatCategories.map(({ node, depth }) => {
              const isSelected =
                selectedCategory === node.slug || selectedCategory === node.id;
              const facetCount = categoryFacets[node.id];
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onCategorySelect(isSelected ? '' : node.slug)}
                  style={{ paddingLeft: `${depth * 12 + 8}px` }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg py-1.5 pr-2 text-left text-sm transition-colors',
                    isSelected
                      ? 'bg-primary/10 font-semibold text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  <span className="truncate">{node.name}</span>
                  {facetCount !== undefined ? (
                    <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                      {facetCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <Separator className="mt-4" />
        </div>
      ) : null}

      {/* Price range */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-foreground">Price range</h3>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor={minPriceId} className="sr-only">
              Minimum price
            </Label>
            <Input
              id={minPriceId}
              type="number"
              min={0}
              placeholder="Min $"
              value={minPriceDraft}
              onChange={(e) => onMinPriceDraftChange(e.target.value)}
              className="h-9 text-sm tabular-nums"
            />
          </div>
          <div>
            <Label htmlFor={maxPriceId} className="sr-only">
              Maximum price
            </Label>
            <Input
              id={maxPriceId}
              type="number"
              min={0}
              placeholder="Max $"
              value={maxPriceDraft}
              onChange={(e) => onMaxPriceDraftChange(e.target.value)}
              className="h-9 text-sm tabular-nums"
            />
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onApplyPriceFilter}
          className="w-full"
        >
          Apply price
        </Button>
      </div>

      <Separator />

      {/* Rating */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-semibold text-foreground">Customer rating</h3>
        <div className="space-y-1">
          {RATING_OPTIONS.map((stars) => {
            const selected = minRating === stars;
            return (
              <button
                key={stars}
                type="button"
                onClick={() => onMinRatingChange(selected ? null : stars)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors',
                  selected
                    ? 'bg-primary/10 font-semibold text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <span className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        'size-3.5',
                        i < stars
                          ? 'fill-primary text-primary'
                          : 'text-muted-foreground/30'
                      )}
                    />
                  ))}
                </span>
                <span>&amp; up</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Vendors (root domain only) */}
      {!lockedVendorId && vendors.length > 0 ? (
        <>
          <Separator />
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-foreground">Vendor</h3>
            <div className="space-y-1">
              {vendors.map((vendor) => {
                const selected = selectedVendor === vendor.id;
                const facetCount = vendorFacets[vendor.id];
                return (
                  <button
                    key={vendor.id}
                    type="button"
                    onClick={() => onVendorSelect(selected ? '' : vendor.id)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition-colors',
                      selected
                        ? 'bg-primary/10 font-semibold text-primary'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )}
                  >
                    <span className="truncate">{vendor.name}</span>
                    {facetCount !== undefined ? (
                      <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                        {facetCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : null}

      {/* Dynamic Variant Attributes */}
      {attributeFacetEntries.map(([attrKey, valueCounts]) => {
        const values = Object.entries(valueCounts);
        if (values.length === 0) return null;
        return (
          <div key={attrKey} className="space-y-2.5">
            <Separator />
            <h3 className="pt-1 text-sm font-semibold text-foreground">{attrKey}</h3>
            <div className="flex flex-wrap gap-1.5">
              {values.map(([val, count]) => {
                const isSelected = activeAttributes[attrKey] === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onAttributeToggle(attrKey, val)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted'
                    )}
                  >
                    <span>{val}</span>
                    <span
                      className={cn(
                        'tabular-nums',
                        isSelected
                          ? 'text-primary-foreground/80'
                          : 'text-muted-foreground'
                      )}
                    >
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
