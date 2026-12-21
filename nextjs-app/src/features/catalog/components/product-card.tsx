'use client';

import { useState, type MouseEvent } from 'react';
import Link from 'next/link';
import {
  GitCompareArrows,
  Heart,
  Loader2,
  Package,
  ShoppingCart,
  Star,
  Store,
} from 'lucide-react';

import { useCart } from '@/features/cart/cart-context';
import { useCompare } from '@/features/catalog/context/compare-context';
import { useWishlist } from '@/features/catalog/context/wishlist-context';
import type { ProductItem } from '@/features/catalog/types';
import {
  getPrimaryVariant,
  getProductPricingSummary,
  getProductPrimaryImage,
  getProductTotalStock,
  getVariantAvailableStock,
} from '@/features/catalog/utils';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { PriceDisplay } from '@/shared/ui/price-display';

export interface ProductCardProps {
  readonly product: ProductItem;
  readonly viewMode?: 'grid' | 'list';
  readonly productHrefBase?: string;
  readonly hideVendorBadge?: boolean;
  readonly className?: string;
}

const LOW_STOCK_THRESHOLD = 5;

export function ProductCard({
  product,
  viewMode = 'grid',
  productHrefBase = '/product',
  hideVendorBadge = false,
  className,
}: ProductCardProps) {
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { isComparing, toggleCompare } = useCompare();

  const [isAdding, setIsAdding] = useState(false);

  const primaryVariant = getPrimaryVariant(product);
  const primaryStock = getVariantAvailableStock(primaryVariant);
  const totalStock = getProductTotalStock(product);
  const isOutOfStock = primaryVariant === null || totalStock <= 0;
  const isLowStock = !isOutOfStock && totalStock <= LOW_STOCK_THRESHOLD;

  const pricing = getProductPricingSummary(product);
  const imageUrl = getProductPrimaryImage(product, primaryVariant?.id ?? null);
  const productUrl = `${productHrefBase}/${product.id}`;

  const wishlisted = primaryVariant ? isWishlisted(primaryVariant.id) : false;
  const comparing = isComparing(product.id);

  async function handleQuickAdd(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!primaryVariant || primaryStock <= 0 || isAdding) return;

    setIsAdding(true);
    try {
      await addItem(primaryVariant.id, 1);
    } finally {
      setIsAdding(false);
    }
  }

  function handleWishlist(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!primaryVariant) return;
    void toggleWishlist(primaryVariant.id);
  }

  function handleCompare(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    toggleCompare(product.id, product.title);
  }

  const isList = viewMode === 'list';

  return (
    <article
      className={cn(
        'group relative flex overflow-hidden rounded-2xl border border-border bg-card text-card-foreground transition-colors hover:border-primary/40',
        isList ? 'flex-col sm:flex-row' : 'flex-col',
        className
      )}
    >
      {/* Image container */}
      <div
        className={cn(
          'relative shrink-0 overflow-hidden bg-muted',
          isList ? 'aspect-4/3 sm:aspect-square sm:w-52' : 'aspect-square w-full'
        )}
      >
        <Link
          href={productUrl}
          className="block size-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`View ${product.title}`}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={product.title}
              loading="lazy"
              className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <Package className="size-10 opacity-40" />
            </div>
          )}
        </Link>

        {/* Top-left status badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {pricing.discountPercent !== null ? (
            <Badge variant="destructive" className="px-2 py-0.5 text-[11px] font-semibold">
              {pricing.discountPercent}% OFF
            </Badge>
          ) : null}
          {isOutOfStock ? (
            <Badge
              variant="secondary"
              className="bg-background/90 px-2 py-0.5 text-[11px] font-semibold text-foreground backdrop-blur-xs"
            >
              Sold Out
            </Badge>
          ) : isLowStock ? (
            <Badge
              variant="secondary"
              className="bg-background/90 px-2 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-xs"
            >
              Only {totalStock} left
            </Badge>
          ) : null}
          {!isOutOfStock && product.fastDelivery ? (
            <Badge
              variant="secondary"
              className="bg-background/90 px-2 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-xs"
            >
              Fast Delivery
            </Badge>
          ) : null}
          {!isOutOfStock && product.freeShipping ? (
            <Badge
              variant="secondary"
              className="bg-background/90 px-2 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-xs"
            >
              Free Shipping
            </Badge>
          ) : null}
        </div>

        {/* Top-right quick icon controls (sibling to Link, never nested inside Link) */}
        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleWishlist}
            disabled={!primaryVariant}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={wishlisted}
            className={cn(
              'flex size-8 items-center justify-center rounded-full border border-border bg-background/90 text-foreground backdrop-blur-xs transition-colors hover:bg-background disabled:opacity-40',
              wishlisted && 'border-destructive/40 text-destructive'
            )}
          >
            <Heart className={cn('size-4', wishlisted && 'fill-current')} />
          </button>

          <button
            type="button"
            onClick={handleCompare}
            aria-label={comparing ? 'Remove from compare' : 'Add to compare'}
            aria-pressed={comparing}
            className={cn(
              'flex size-8 items-center justify-center rounded-full border border-border bg-background/90 text-foreground backdrop-blur-xs transition-colors hover:bg-background',
              comparing && 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
            )}
          >
            <GitCompareArrows className="size-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          {!hideVendorBadge && product.vendor ? (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Store className="size-3.5 shrink-0 text-primary" />
              <span className="truncate font-medium">{product.vendor.name}</span>
            </div>
          ) : null}

          <Link
            href={productUrl}
            className="line-clamp-2 block text-sm font-semibold leading-snug text-foreground transition-colors hover:text-primary sm:text-base"
          >
            {product.title}
          </Link>

          {isList && product.description ? (
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {product.description}
            </p>
          ) : null}

          {/* Rating row */}
          <div className="flex items-center gap-1.5 pt-0.5">
            <Star
              className={cn(
                'size-3.5',
                product.reviewCount > 0
                  ? 'fill-primary text-primary'
                  : 'text-muted-foreground/40'
              )}
            />
            <span className="text-xs font-medium text-foreground tabular-nums">
              {product.reviewCount > 0 ? product.avgRating.toFixed(1) : 'New'}
            </span>
            {product.reviewCount > 0 ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                ({product.reviewCount})
              </span>
            ) : null}
          </div>
        </div>

        {/* Footer: Price + Quick Add */}
        <div
          className={cn(
            'flex items-center justify-between gap-2 border-t border-border/60 pt-3',
            isList && 'sm:justify-between'
          )}
        >
          <PriceDisplay
            price={pricing.displayPrice}
            compareAtPrice={pricing.compareAtPrice}
            size="md"
            showDiscountBadge={false}
          />

          <Button
            type="button"
            size="sm"
            variant={isOutOfStock ? 'secondary' : 'default'}
            disabled={isOutOfStock || isAdding}
            onClick={(e) => void handleQuickAdd(e)}
            className="shrink-0 gap-1.5 rounded-full px-3.5 text-xs font-medium"
          >
            {isAdding ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <ShoppingCart className="size-3.5" />
            )}
            <span>{isOutOfStock ? 'Sold Out' : 'Quick Add'}</span>
          </Button>
        </div>
      </div>
    </article>
  );
}
