'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  GitCompareArrows,
  Loader2,
  Package,
  RefreshCw,
  ShoppingCart,
  Star,
  Store,
  Trash2,
  X,
} from 'lucide-react';

import { useCart } from '@/features/cart/cart-context';
import { fetchProductsByIdsAction } from '@/features/catalog/actions';
import {
  MAX_COMPARE_ITEMS,
  useCompare,
} from '@/features/catalog/context/compare-context';
import type { ProductItem } from '@/features/catalog/types';
import {
  extractAttributeUnion,
  getPrimaryVariant,
  getProductPricingSummary,
  getProductPrimaryImage,
  getProductTotalStock,
  getVariantAvailableStock,
} from '@/features/catalog/utils';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { PriceDisplay } from '@/shared/ui/price-display';
import { Skeleton } from '@/shared/ui/skeleton';

export function CompareView() {
  const { compareIds, removeCompare, clearCompare } = useCompare();
  const { addItem } = useCart();

  const [loadedState, setLoadedState] = useState<{
    readonly itemsById: Readonly<Record<string, ProductItem>>;
    readonly fetchedKey: string;
    readonly error: string | null;
  }>({ itemsById: {}, fetchedKey: '', error: null });
  const [retryNonce, setRetryNonce] = useState(0);
  const [addingId, setAddingId] = useState<string | null>(null);

  const idsKey = compareIds.join(',');
  const missingIds = useMemo(
    () => compareIds.filter((id) => !loadedState.itemsById[id]),
    [compareIds, loadedState.itemsById]
  );
  const needsFetch = missingIds.length > 0;

  useEffect(() => {
    if (compareIds.length === 0 || !needsFetch) return;

    let cancelled = false;
    void fetchProductsByIdsAction(compareIds).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setLoadedState((prev) => ({
          ...prev,
          fetchedKey: `${idsKey}:${retryNonce}`,
          error: result.error,
        }));
        return;
      }

      for (const id of result.data.notFoundIds) {
        removeCompare(id);
      }

      const nextMap: Record<string, ProductItem> = {};
      for (const product of result.data.products) {
        nextMap[product.id] = product;
      }
      setLoadedState({
        itemsById: nextMap,
        fetchedKey: `${idsKey}:${retryNonce}`,
        error: null,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [idsKey, compareIds, needsFetch, retryNonce, removeCompare]);

  const fetchSignature = `${idsKey}:${retryNonce}`;
  const loading = needsFetch && loadedState.fetchedKey !== fetchSignature;
  const fetchError =
    loadedState.fetchedKey === fetchSignature ? loadedState.error : null;

  const products = useMemo(
    () =>
      compareIds
        .map((id) => loadedState.itemsById[id])
        .filter((item): item is ProductItem => item !== undefined),
    [compareIds, loadedState.itemsById]
  );

  const attributeKeys = useMemo(() => {
    const allVariants = products.flatMap((p) => p.variants);
    return extractAttributeUnion(allVariants).map((entry) => entry.key);
  }, [products]);

  async function handleAddToCart(product: ProductItem) {
    const primary = getPrimaryVariant(product);
    if (!primary || getVariantAvailableStock(primary) <= 0) return;
    setAddingId(product.id);
    try {
      await addItem(primary.id, 1, { openDrawer: true });
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Compare Products
          </h1>
          <p className="text-sm text-muted-foreground">
            Side-by-side specifications for up to {MAX_COMPARE_ITEMS} products.
          </p>
        </div>

        {compareIds.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={clearCompare}
            className="gap-1.5"
          >
            <Trash2 className="size-4" />
            Clear All
          </Button>
        ) : null}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {compareIds.map((id) => (
            <div key={id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <Skeleton className="aspect-square w-full rounded-xl" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      ) : fetchError ? (
        <EmptyState
          icon={<AlertCircle className="size-6 text-destructive" />}
          title="Could not load comparison"
          description={fetchError}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="gap-2"
            >
              <RefreshCw className="size-4" />
              Try Again
            </Button>
          }
        />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<GitCompareArrows className="size-6" />}
          title="No products selected to compare"
          description="Click the compare icon on any product card to evaluate specifications, prices, and stock side by side."
          action={
            <Button asChild>
              <Link href="/products">Browse Catalog</Link>
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="w-44 p-4 align-top text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Product
                </th>
                {products.map((product) => {
                  const primary = getPrimaryVariant(product);
                  const imageUrl = getProductPrimaryImage(product, primary?.id ?? null);
                  return (
                    <th key={product.id} className="min-w-52 p-4 align-top">
                      <div className="space-y-3">
                        <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
                          <Link href={`/product/${product.id}`} className="block size-full">
                            {imageUrl ? (
                              <img
                                src={imageUrl}
                                alt={product.title}
                                className="size-full object-cover"
                              />
                            ) : (
                              <div className="flex size-full items-center justify-center text-muted-foreground">
                                <Package className="size-10 opacity-40" />
                              </div>
                            )}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeCompare(product.id)}
                            aria-label={`Remove ${product.title} from comparison`}
                            className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full border border-border bg-background/90 text-foreground transition-colors hover:bg-background"
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>

                        <Link
                          href={`/product/${product.id}`}
                          className="line-clamp-2 block text-sm font-semibold text-foreground hover:text-primary"
                        >
                          {product.title}
                        </Link>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {/* Price */}
              <tr>
                <th className="bg-muted/30 p-4 font-medium text-muted-foreground">
                  Price
                </th>
                {products.map((product) => {
                  const pricing = getProductPricingSummary(product);
                  return (
                    <td key={product.id} className="p-4">
                      <PriceDisplay
                        price={pricing.displayPrice}
                        compareAtPrice={pricing.compareAtPrice}
                        size="md"
                      />
                    </td>
                  );
                })}
              </tr>

              {/* Vendor */}
              <tr>
                <th className="bg-muted/30 p-4 font-medium text-muted-foreground">
                  Vendor
                </th>
                {products.map((product) => (
                  <td key={product.id} className="p-4">
                    {product.vendor ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <Store className="size-3.5 text-primary" />
                        {product.vendor.name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                ))}
              </tr>

              {/* Rating */}
              <tr>
                <th className="bg-muted/30 p-4 font-medium text-muted-foreground">
                  Rating
                </th>
                {products.map((product) => (
                  <td key={product.id} className="p-4">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Star className="size-4 fill-primary text-primary" />
                      <span className="font-medium text-foreground">
                        {product.reviewCount > 0
                          ? product.avgRating.toFixed(1)
                          : 'No ratings'}
                      </span>
                      {product.reviewCount > 0 ? (
                        <span className="text-xs text-muted-foreground">
                          ({product.reviewCount})
                        </span>
                      ) : null}
                    </span>
                  </td>
                ))}
              </tr>

              {/* Stock */}
              <tr>
                <th className="bg-muted/30 p-4 font-medium text-muted-foreground">
                  Availability
                </th>
                {products.map((product) => {
                  const totalStock = getProductTotalStock(product);
                  return (
                    <td key={product.id} className="p-4">
                      {totalStock <= 0 ? (
                        <span className="font-medium text-destructive">Out of Stock</span>
                      ) : totalStock <= 5 ? (
                        <span className="font-medium text-destructive tabular-nums">
                          Only {totalStock} left
                        </span>
                      ) : (
                        <span className="font-medium text-primary tabular-nums">
                          In Stock ({totalStock > 100 ? '100+' : totalStock})
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>

              {/* Dynamic union of variant attributes */}
              {attributeKeys.map((attrKey) => (
                <tr key={attrKey}>
                  <th className="bg-muted/30 p-4 font-medium text-muted-foreground">
                    {attrKey}
                  </th>
                  {products.map((product) => {
                    const values = Array.from(
                      new Set(
                        product.variants
                          .map((v) => v.attributes[attrKey])
                          .filter(
                            (v): v is string | number | boolean =>
                              v !== undefined && v !== null && v !== ''
                          )
                          .map(String)
                      )
                    );
                    return (
                      <td key={product.id} className="p-4 text-foreground">
                        {values.length > 0 ? (
                          values.join(', ')
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* Action row */}
              <tr>
                <th className="bg-muted/30 p-4 font-medium text-muted-foreground">
                  Action
                </th>
                {products.map((product) => {
                  const primary = getPrimaryVariant(product);
                  const outOfStock =
                    !primary || getVariantAvailableStock(primary) <= 0;
                  const busy = addingId === product.id;

                  return (
                    <td key={product.id} className="p-4">
                      <Button
                        type="button"
                        size="sm"
                        disabled={outOfStock || busy}
                        onClick={() => void handleAddToCart(product)}
                        className="w-full gap-1.5 rounded-full"
                      >
                        {busy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <ShoppingCart className="size-3.5" />
                        )}
                        <span>{outOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
                      </Button>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
