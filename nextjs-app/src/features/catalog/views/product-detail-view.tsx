'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  GitCompareArrows,
  Heart,
  Loader2,
  Minus,
  Plus,
  ShoppingCart,
  Star,
  Store,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';

import { useCart } from '@/features/cart/cart-context';
import { ProductGallery } from '@/features/catalog/components/product-gallery';
import { ReviewSection } from '@/features/catalog/components/review-section';
import { SafeMarkdown } from '@/features/catalog/components/safe-markdown';
import { useCompare } from '@/features/catalog/context/compare-context';
import { useWishlist } from '@/features/catalog/context/wishlist-context';
import type {
  ProductItem,
  ProductReviewItem,
  ProductVariantItem,
  ReviewAggregates,
  ReviewEligibility,
} from '@/features/catalog/types';
import {
  extractAttributeUnion,
  findImageIdForVariant,
  getPrimaryVariant,
  getSortedProductImages,
  getVariantAvailableStock,
  getVendorStorefrontUrl,
} from '@/features/catalog/utils';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { PriceDisplay } from '@/shared/ui/price-display';
import { Separator } from '@/shared/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';

export interface ProductDetailViewProps {
  readonly product: ProductItem;
  readonly reviews: readonly ProductReviewItem[];
  readonly aggregates: ReviewAggregates;
  readonly eligibility: ReviewEligibility;
  readonly isAuthenticated: boolean;
  readonly categoryHrefBase?: string;
}

const LOW_STOCK_THRESHOLD = 5;

function getNormalizedAttributeValue(
  variant: ProductVariantItem,
  key: string
): string | null {
  for (const [rawKey, rawValue] of Object.entries(variant.attributes)) {
    if (rawKey.trim() === key) {
      if (rawValue === null || rawValue === undefined || rawValue === '') {
        return null;
      }
      return String(rawValue);
    }
  }
  return null;
}

function findBestMatchingVariant(
  variants: readonly ProductVariantItem[],
  selectedAttrs: Readonly<Record<string, string>>,
  changedKey: string,
  changedValue: string
): ProductVariantItem | null {
  const desired = { ...selectedAttrs, [changedKey]: changedValue };

  // 1. Exact match on all selected attributes
  const exact = variants.find((variant) =>
    Object.entries(desired).every(
      ([k, v]) => getNormalizedAttributeValue(variant, k) === v
    )
  );
  if (exact) return exact;

  // 2. Fallback: prefer an in-stock variant matching the newly clicked attribute value
  const matching = variants.filter(
    (variant) => getNormalizedAttributeValue(variant, changedKey) === changedValue
  );
  const inStockMatch = matching.find(
    (variant) => getVariantAvailableStock(variant) > 0
  );
  return inStockMatch ?? matching[0] ?? null;
}

export function ProductDetailView({
  product,
  reviews,
  aggregates,
  eligibility,
  isAuthenticated,
  categoryHrefBase = '/category',
}: ProductDetailViewProps) {
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { isComparing, toggleCompare } = useCompare();

  const initialVariant = getPrimaryVariant(product);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    initialVariant?.id ?? null
  );
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);

  const selectedVariant = useMemo(
    () =>
      product.variants.find((v) => v.id === selectedVariantId) ??
      initialVariant ??
      null,
    [product.variants, selectedVariantId, initialVariant]
  );

  const attributeGroups = useMemo(
    () => extractAttributeUnion(product.variants),
    [product.variants]
  );

  const selectedAttributes = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    if (!selectedVariant) return map;
    for (const [rawKey, rawValue] of Object.entries(selectedVariant.attributes)) {
      const key = rawKey.trim();
      if (!key || rawValue === null || rawValue === undefined || rawValue === '') {
        continue;
      }
      map[key] = String(rawValue);
    }
    return map;
  }, [selectedVariant]);

  const galleryImages = useMemo(
    () => getSortedProductImages(product.images),
    [product.images]
  );

  const activeImageId = useMemo(
    () =>
      findImageIdForVariant(
        galleryImages,
        product.variants,
        selectedVariant?.id ?? null
      ),
    [galleryImages, product.variants, selectedVariant?.id]
  );

  const availableStock = getVariantAvailableStock(selectedVariant);
  const isOutOfStock = selectedVariant === null || availableStock <= 0;
  const isLowStock = !isOutOfStock && availableStock <= LOW_STOCK_THRESHOLD;
  const clampedQuantity = isOutOfStock ? 1 : Math.min(quantity, availableStock);

  const wishlisted = selectedVariant ? isWishlisted(selectedVariant.id) : false;
  const comparing = isComparing(product.id);

  function handleSelectAttribute(key: string, value: string) {
    const nextVariant = findBestMatchingVariant(
      product.variants,
      selectedAttributes,
      key,
      value
    );
    if (nextVariant) {
      setSelectedVariantId(nextVariant.id);
      const nextStock = getVariantAvailableStock(nextVariant);
      setQuantity((prev) => (nextStock > 0 ? Math.min(prev, nextStock) : 1));
    }
  }

  async function handleAddToCart() {
    if (!selectedVariant || isOutOfStock || isAdding) return;
    setIsAdding(true);
    try {
      await addItem(selectedVariant.id, clampedQuantity, { openDrawer: true });
    } finally {
      setIsAdding(false);
    }
  }

  const displayPrice = selectedVariant?.price ?? product.basePrice;
  const compareAtPrice = selectedVariant?.compareAtPrice ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
      >
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <ChevronRight className="size-3.5" />
        <Link href="/products" className="hover:text-foreground">
          Products
        </Link>
        {product.category ? (
          <>
            <ChevronRight className="size-3.5" />
            <Link
              href={`${categoryHrefBase}/${product.category.slug}`}
              className="hover:text-foreground"
            >
              {product.category.name}
            </Link>
          </>
        ) : null}
        <ChevronRight className="size-3.5" />
        <span className="truncate font-medium text-foreground">{product.title}</span>
      </nav>

      {/* Main 2-column product section */}
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left: Embla Gallery */}
        <div className="lg:col-span-6">
          <ProductGallery
            images={galleryImages}
            productTitle={product.title}
            activeImageId={activeImageId}
            activeVariantId={selectedVariant?.id ?? null}
          />
        </div>

        {/* Right: Buy box */}
        <div className="space-y-6 lg:col-span-6">
          {/* Vendor + Title + Rating */}
          <div className="space-y-3">
            {product.vendor ? (
              <a
                href={getVendorStorefrontUrl(product.vendor.slug)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                <Store className="size-4" />
                <span>{product.vendor.name}</span>
                <ArrowUpRight className="size-3.5" />
              </a>
            ) : null}

            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
              {product.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-sm">
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={cn(
                        'size-4',
                        star <= Math.round(aggregates.averageRating)
                          ? 'fill-primary text-primary'
                          : 'text-muted-foreground/30'
                      )}
                    />
                  ))}
                </div>
                <span className="font-semibold text-foreground tabular-nums">
                  {aggregates.totalCount > 0
                    ? aggregates.averageRating.toFixed(1)
                    : 'No ratings yet'}
                </span>
                {aggregates.totalCount > 0 ? (
                  <span className="text-muted-foreground tabular-nums">
                    ({aggregates.totalCount}{' '}
                    {aggregates.totalCount === 1 ? 'review' : 'reviews'})
                  </span>
                ) : null}
              </div>

              {selectedVariant ? (
                <span className="font-mono text-xs text-muted-foreground">
                  SKU: {selectedVariant.sku}
                </span>
              ) : null}
            </div>

            {!isOutOfStock && (product.fastDelivery || product.freeShipping) ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {product.fastDelivery ? (
                  <Badge variant="secondary" className="px-2.5 py-0.5 text-xs font-medium">
                    Fast Delivery
                  </Badge>
                ) : null}
                {product.freeShipping ? (
                  <Badge variant="outline" className="px-2.5 py-0.5 text-xs font-medium">
                    Free Shipping
                  </Badge>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Pricing + Stock status */}
          <div className="space-y-2.5 rounded-2xl border border-border bg-card p-5">
            <PriceDisplay
              price={displayPrice}
              compareAtPrice={compareAtPrice}
              size="lg"
              showDiscountBadge
            />

            <div className="flex items-center gap-2 text-sm">
              {isOutOfStock ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                  <AlertTriangle className="size-4" />
                  Out of Stock
                </span>
              ) : isLowStock ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                  <AlertTriangle className="size-4" />
                  Only {availableStock} left in stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                  <CheckCircle2 className="size-4" />
                  In Stock ({availableStock > 100 ? '100+' : availableStock} available)
                </span>
              )}
            </div>
          </div>

          {/* Dynamic Attribute Pill Selectors (or SKU selector if no attributes) */}
          {attributeGroups.length > 0 ? (
            <div className="space-y-4">
              {attributeGroups.map((group) => (
                <div key={group.key} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-foreground">{group.key}</span>
                    <span className="text-muted-foreground">
                      {selectedAttributes[group.key] ?? 'Select'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {group.values.map((val) => {
                      const isSelected = selectedAttributes[group.key] === val;
                      const candidate = findBestMatchingVariant(
                        product.variants,
                        selectedAttributes,
                        group.key,
                        val
                      );
                      const candidateStock = getVariantAvailableStock(candidate);
                      const valueOutOfStock = candidateStock <= 0;

                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => handleSelectAttribute(group.key, val)}
                          aria-pressed={isSelected}
                          className={cn(
                            'rounded-full border px-4 py-1.5 text-sm font-medium transition-colors',
                            isSelected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-card text-foreground hover:border-primary/50',
                            valueOutOfStock &&
                              !isSelected &&
                              'border-dashed text-muted-foreground line-through opacity-65'
                          )}
                        >
                          {val}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : product.variants.length > 1 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-foreground">Variant</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {selectedVariant?.sku ?? 'Select'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const isSelected = selectedVariant?.id === variant.id;
                  const variantStock = getVariantAvailableStock(variant);
                  const variantOutOfStock = variantStock <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity((prev) =>
                          variantStock > 0 ? Math.min(prev, variantStock) : 1
                        );
                      }}
                      aria-pressed={isSelected}
                      className={cn(
                        'rounded-full border px-4 py-1.5 font-mono text-xs font-medium transition-colors',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-foreground hover:border-primary/50',
                        variantOutOfStock &&
                          !isSelected &&
                          'border-dashed text-muted-foreground line-through opacity-65'
                      )}
                    >
                      {variant.sku}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <Separator />

          {/* Quantity + Actions */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Quantity stepper clamped to available stock */}
              <div className="inline-flex h-11 items-center rounded-full border border-border bg-card px-1">
                <button
                  type="button"
                  disabled={isOutOfStock || clampedQuantity <= 1}
                  onClick={() => setQuantity(Math.max(1, clampedQuantity - 1))}
                  aria-label="Decrease quantity"
                  className="flex size-9 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                >
                  <Minus className="size-4" />
                </button>
                <span className="min-w-10 text-center text-sm font-semibold tabular-nums">
                  {clampedQuantity}
                </span>
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => {
                    if (clampedQuantity >= availableStock) {
                      toast.error(`Only ${availableStock} left in stock.`);
                      return;
                    }
                    setQuantity(Math.min(availableStock, clampedQuantity + 1));
                  }}
                  aria-label="Increase quantity"
                  className="flex size-9 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                >
                  <Plus className="size-4" />
                </button>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={isOutOfStock || isAdding}
                onClick={() => void handleAddToCart()}
                className="h-11 flex-1 gap-2 rounded-full px-6 text-sm font-semibold"
              >
                {isAdding ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ShoppingCart className="size-4" />
                )}
                <span>{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={!selectedVariant}
                onClick={() => {
                  if (selectedVariant) {
                    void toggleWishlist(selectedVariant.id);
                  }
                }}
                className="gap-2 rounded-full"
              >
                <Heart
                  className={cn(
                    'size-4',
                    wishlisted && 'fill-destructive text-destructive'
                  )}
                />
                <span>{wishlisted ? 'Wishlisted' : 'Save to Wishlist'}</span>
              </Button>

              <Button
                type="button"
                variant={comparing ? 'secondary' : 'outline'}
                onClick={() => toggleCompare(product.id, product.title)}
                className="gap-2 rounded-full"
              >
                <GitCompareArrows className="size-4" />
                <span>{comparing ? 'In Compare' : 'Compare'}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs: Description / Specifications / Verified Reviews */}
      <section className="mt-14">
        <Tabs defaultValue="description" className="space-y-6">
          <TabsList className="w-full justify-start border-b border-border bg-transparent p-0 rounded-none h-auto gap-6">
            <TabsTrigger
              value="description"
              className="rounded-none border-b-2 border-transparent px-1 pb-3 pt-1 text-sm font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              Description
            </TabsTrigger>
            <TabsTrigger
              value="specifications"
              className="rounded-none border-b-2 border-transparent px-1 pb-3 pt-1 text-sm font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              Specifications
            </TabsTrigger>
            <TabsTrigger
              value="reviews"
              className="rounded-none border-b-2 border-transparent px-1 pb-3 pt-1 text-sm font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
            >
              Verified Reviews ({aggregates.totalCount})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="description" className="pt-2">
            <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
              <SafeMarkdown content={product.description} />
            </div>
          </TabsContent>

          <TabsContent value="specifications" className="pt-2">
            <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6">
              <dl className="grid gap-4 sm:grid-cols-2">
                {selectedVariant ? (
                  <div className="flex items-center justify-between border-b border-border/60 pb-2.5 text-sm">
                    <dt className="text-muted-foreground">SKU</dt>
                    <dd className="font-mono font-medium text-foreground">
                      {selectedVariant.sku}
                    </dd>
                  </div>
                ) : null}
                {product.category ? (
                  <div className="flex items-center justify-between border-b border-border/60 pb-2.5 text-sm">
                    <dt className="text-muted-foreground">Category</dt>
                    <dd className="font-medium text-foreground">
                      {product.category.name}
                    </dd>
                  </div>
                ) : null}
                {product.vendor ? (
                  <div className="flex items-center justify-between border-b border-border/60 pb-2.5 text-sm">
                    <dt className="text-muted-foreground">Merchant</dt>
                    <dd className="font-medium text-foreground">
                      {product.vendor.name}
                    </dd>
                  </div>
                ) : null}
                <div className="flex items-center justify-between border-b border-border/60 pb-2.5 text-sm">
                  <dt className="text-muted-foreground">Available Options</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {product.variants.length}
                  </dd>
                </div>
                {attributeGroups.map((group) => (
                  <div
                    key={group.key}
                    className="flex items-center justify-between gap-4 border-b border-border/60 pb-2.5 text-sm"
                  >
                    <dt className="text-muted-foreground">{group.key}</dt>
                    <dd className="flex flex-wrap justify-end gap-1">
                      {group.values.map((val) => (
                        <Badge key={val} variant="secondary" className="text-xs font-normal">
                          {val}
                        </Badge>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </TabsContent>

          <TabsContent value="reviews" className="pt-2">
            <ReviewSection
              productId={product.id}
              reviews={reviews}
              aggregates={aggregates}
              eligibility={eligibility}
              isAuthenticated={isAuthenticated}
            />
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}
