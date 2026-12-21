import Link from 'next/link';
import { Package, ShoppingBag, Star } from 'lucide-react';

import type { ResolvedSectionProduct } from '@/features/storefront/vendor/types';
import {
  buildVendorHref,
  sanitizeCssColor,
} from '@/features/storefront/vendor/utils';
import { formatCurrency } from '@/shared/lib/format';
import { resolveMediaUrl } from '@/shared/lib/media';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

export interface SectionProductCardProps {
  readonly product: ResolvedSectionProduct;
  readonly basePath?: string;
  readonly showPrice?: boolean;
  readonly showRating?: boolean;
  readonly showAddToCart?: boolean;
  readonly badgeText?: string;
  readonly badgeColor?: string;
  readonly badgeTextColor?: string;
  readonly urgencyText?: string;
  readonly compact?: boolean;
}

export function SectionProductCard({
  product,
  basePath = '',
  showPrice = true,
  showRating = true,
  showAddToCart = false,
  badgeText,
  badgeColor,
  badgeTextColor,
  urgencyText,
  compact = false,
}: SectionProductCardProps) {
  const imageUrl = resolveMediaUrl(product.images?.[0]?.url);
  const productHref = buildVendorHref(basePath, `/product/${product.id}`);
  const safeBadgeColor = sanitizeCssColor(badgeColor);
  const safeBadgeTextColor = sanitizeCssColor(badgeTextColor);
  const rating =
    typeof product.avgRating === 'number' && Number.isFinite(product.avgRating)
      ? product.avgRating
      : null;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground transition-colors hover:border-primary/40">
      <Link
        href={productHref}
        className="relative block aspect-square w-full overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={product.title}
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground/50">
            <Package className="size-10" aria-hidden="true" />
          </div>
        )}

        {badgeText || product.fastDelivery || product.freeShipping ? (
          <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
            {badgeText ? (
              <span
                className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-primary-foreground shadow-xs"
                style={{
                  ...(safeBadgeColor ? { backgroundColor: safeBadgeColor } : {}),
                  ...(safeBadgeTextColor ? { color: safeBadgeTextColor } : {}),
                }}
              >
                {badgeText}
              </span>
            ) : null}
            {product.fastDelivery ? (
              <span className="rounded-full bg-background/90 px-2.5 py-0.5 text-[11px] font-medium text-foreground shadow-xs backdrop-blur-xs">
                Fast Delivery
              </span>
            ) : null}
            {product.freeShipping ? (
              <span className="rounded-full bg-background/90 px-2.5 py-0.5 text-[11px] font-medium text-foreground shadow-xs backdrop-blur-xs">
                Free Shipping
              </span>
            ) : null}
          </div>
        ) : null}
      </Link>

      <div className={cn('flex flex-1 flex-col justify-between gap-2', compact ? 'p-3' : 'p-4')}>
        <div className="space-y-1">
          <Link
            href={productHref}
            className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors hover:text-primary"
          >
            {product.title}
          </Link>

          {showRating && rating !== null && rating > 0 ? (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Star
                className="size-3.5 fill-primary text-primary"
                aria-hidden="true"
              />
              <span className="font-medium text-foreground">
                {rating.toFixed(1)}
              </span>
            </div>
          ) : null}
        </div>

        <div className="space-y-2 pt-1">
          {showPrice ? (
            <p className="text-base font-bold tracking-tight text-foreground">
              {formatCurrency(product.basePrice)}
            </p>
          ) : null}

          {urgencyText ? (
            <p className="text-xs font-medium text-primary">{urgencyText}</p>
          ) : null}

          {showAddToCart ? (
            <Button asChild size="sm" variant="secondary" className="w-full">
              <Link href={productHref}>
                <ShoppingBag className="mr-1.5 size-3.5" aria-hidden="true" />
                Select Options
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
