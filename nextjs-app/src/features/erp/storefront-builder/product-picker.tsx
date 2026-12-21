'use client';

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Package, Plus, Search, X } from 'lucide-react';

import type { VendorProduct } from '@/features/erp/catalog/types';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { formatCurrency } from '@/shared/lib/format';
import { resolveMediaUrl } from '@/shared/lib/media';

interface ProductPickerProps {
  readonly products: readonly VendorProduct[];
  readonly selectedIds: readonly string[];
  readonly maxItems: number;
  readonly onChange: (nextIds: readonly string[]) => void;
}

export function ProductPicker({
  products,
  selectedIds,
  maxItems,
  onChange,
}: ProductPickerProps) {
  const [query, setQuery] = useState('');

  const isProductInStock = (p: VendorProduct): boolean =>
    p.variants.some((v) => v.trackInventory === false || v.stock > 0);

  const publishedProducts = useMemo(
    () =>
      products.filter(
        (p) => p.status === 'published' && isProductInStock(p)
      ),
    [products]
  );

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publishedProducts
      .filter((p) => !selectedIds.includes(p.id))
      .filter((p) => !q || p.title.toLowerCase().includes(q))
      .slice(0, 8);
  }, [publishedProducts, selectedIds, query]);

  const addProduct = (id: string): void => {
    if (selectedIds.length >= maxItems || selectedIds.includes(id)) return;
    onChange([...selectedIds, id]);
  };

  const removeProduct = (id: string): void => {
    onChange(selectedIds.filter((item) => item !== id));
  };

  const moveProduct = (index: number, direction: -1 | 1): void => {
    const target = index + direction;
    if (target < 0 || target >= selectedIds.length) return;
    const copy = [...selectedIds];
    const current = copy[index];
    const swap = copy[target];
    if (!current || !swap) return;
    copy[index] = swap;
    copy[target] = current;
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Selected Products</span>
        <span className="font-mono font-medium">
          {selectedIds.length}/{maxItems} selected
        </span>
      </div>

      {selectedIds.length > 0 ? (
        <div className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-2">
          {selectedIds.map((id, index) => {
            const p = productMap.get(id);
            return (
              <div
                key={id}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs"
              >
                <span className="truncate font-medium text-foreground">
                  {index + 1}. {p?.title ?? id}
                  {p && !isProductInStock(p) ? (
                    <span className="ml-1.5 rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                      Out of stock
                    </span>
                  ) : null}
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    disabled={index === 0}
                    onClick={() => moveProduct(index, -1)}
                  >
                    <ArrowUp className="size-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    disabled={index === selectedIds.length - 1}
                    onClick={() => moveProduct(index, 1)}
                  >
                    <ArrowDown className="size-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-6 text-destructive"
                    onClick={() => removeProduct(id)}
                  >
                    <X className="size-3" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search published products..."
          className="h-8 pl-8 text-xs"
          disabled={selectedIds.length >= maxItems}
        />
      </div>

      <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
        {searchResults.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            {selectedIds.length >= maxItems
              ? 'Maximum products selected.'
              : 'No matching published products.'}
          </p>
        ) : (
          searchResults.map((product) => {
            const thumb = resolveMediaUrl(product.images[0]?.url);
            const price = product.variants[0]?.price ?? product.basePrice ?? 0;
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => addProduct(product.id)}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded bg-muted">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb}
                        alt={product.title}
                        className="size-full object-cover"
                      />
                    ) : (
                      <Package className="size-3.5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {product.title}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {formatCurrency(price)}
                    </p>
                  </div>
                </div>
                <Plus className="size-3.5 shrink-0 text-primary" />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
