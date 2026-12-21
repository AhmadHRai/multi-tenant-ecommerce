'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Heart,
  Loader2,
  Package,
  ShoppingCart,
  Store,
  Trash2,
} from 'lucide-react';

import { useCart } from '@/features/cart/cart-context';
import { useWishlist } from '@/features/catalog/context/wishlist-context';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { PriceDisplay } from '@/shared/ui/price-display';

export interface WishlistViewProps {
  readonly isAuthenticated: boolean;
}

export function WishlistView({ isAuthenticated }: WishlistViewProps) {
  const { items, isMutating, removeWishlistItem } = useWishlist();
  const { addItem } = useCart();
  const [addingVariantId, setAddingVariantId] = useState<string | null>(null);

  async function handleMoveToCart(variantId: string) {
    setAddingVariantId(variantId);
    try {
      await addItem(variantId, 1, { openDrawer: true });
    } finally {
      setAddingVariantId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="mb-8 border-b border-border pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Saved Wishlist
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Keep track of favorite items and move them straight into your cart when ready.
        </p>
      </div>

      {!isAuthenticated ? (
        <EmptyState
          icon={<Heart className="size-6" />}
          title="Sign in to view your wishlist"
          description="Your saved wishlist syncs across devices once you sign in to your MTEcom account."
          action={
            <Button asChild>
              <Link href="/login?redirect=/wishlist">Sign in</Link>
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Heart className="size-6" />}
          title="Your wishlist is empty"
          description="Tap the heart icon on any product to save it here for later."
          action={
            <Button asChild>
              <Link href="/products">Explore Products</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((entry) => {
            const { variant } = entry;
            const { product } = variant;
            const rawImg =
              variant.images[0]?.url ?? product.images[0]?.url ?? null;
            const imageUrl = resolveMediaUrl(rawImg);
            const isUnavailable =
              (product.status !== undefined &&
                product.status !== 'published') ||
              (product.vendor?.status !== undefined &&
                product.vendor.status !== 'active');
            const isOutOfStock =
              variant.trackInventory !== false && variant.stock <= 0;
            const attrEntries = Object.entries(variant.attributes);
            const isAdding = addingVariantId === variant.id;

            const mediaContent = (
              <>
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={product.title}
                    className="size-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-muted-foreground">
                    <Package className="size-10 opacity-40" />
                  </div>
                )}
                {isUnavailable ? (
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-destructive px-2.5 py-0.5 text-[11px] font-semibold text-destructive-foreground">
                    Unavailable
                  </span>
                ) : null}
              </>
            );

            return (
              <article
                key={entry.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card"
              >
                {isUnavailable ? (
                  <div className="relative aspect-square w-full overflow-hidden bg-muted opacity-75">
                    {mediaContent}
                  </div>
                ) : (
                  <Link
                    href={`/product/${product.id}`}
                    className="relative aspect-square w-full overflow-hidden bg-muted"
                  >
                    {mediaContent}
                  </Link>
                )}

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="space-y-1.5">
                    {product.vendor ? (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Store className="size-3.5 text-primary" />
                        <span className="truncate font-medium">
                          {product.vendor.name}
                        </span>
                      </div>
                    ) : null}

                    {isUnavailable ? (
                      <p className="line-clamp-2 text-sm font-semibold text-muted-foreground">
                        {product.title}
                      </p>
                    ) : (
                      <Link
                        href={`/product/${product.id}`}
                        className="line-clamp-2 block text-sm font-semibold text-foreground hover:text-primary"
                      >
                        {product.title}
                      </Link>
                    )}

                    {attrEntries.length > 0 ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {attrEntries
                          .map(([k, v]) => `${k}: ${String(v)}`)
                          .join(' · ')}
                      </p>
                    ) : null}

                    <PriceDisplay
                      price={variant.price}
                      compareAtPrice={variant.compareAtPrice}
                      size="md"
                    />
                  </div>

                  <div className="flex items-center gap-2 border-t border-border/60 pt-3">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isUnavailable || isOutOfStock || isAdding}
                      onClick={() => void handleMoveToCart(variant.id)}
                      className="flex-1 gap-1.5 rounded-full text-xs"
                    >
                      {isAdding ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <ShoppingCart className="size-3.5" />
                      )}
                      <span>
                        {isUnavailable
                          ? 'Unavailable'
                          : isOutOfStock
                            ? 'Out of Stock'
                            : 'Add to Cart'}
                      </span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={isMutating}
                      onClick={() => void removeWishlistItem(variant.id)}
                      aria-label={`Remove ${product.title} from wishlist`}
                      className="size-8 shrink-0 rounded-full text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
