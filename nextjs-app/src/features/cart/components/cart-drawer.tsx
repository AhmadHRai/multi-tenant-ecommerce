'use client';

import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Store, Trash2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

import { useCart } from '@/features/cart/cart-context';
import { getCartCheckoutBlockers } from '@/features/cart/utils';
import { getCartItemAvailableStock, type CartItemData } from '@/features/cart/types';
import { formatCurrency } from '@/shared/lib/format';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { Separator } from '@/shared/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/shared/ui/sheet';

interface VendorGroup {
  readonly vendorId: string;
  readonly vendorName: string;
  readonly vendorSlug: string;
  readonly items: CartItemData[];
}

function groupByVendor(items: readonly CartItemData[]): readonly VendorGroup[] {
  const map = new Map<string, VendorGroup>();
  for (const item of items) {
    const vendor = item.variant.product.vendor;
    const existing = map.get(vendor.id);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(vendor.id, {
        vendorId: vendor.id,
        vendorName: vendor.name,
        vendorSlug: vendor.slug,
        items: [item],
      });
    }
  }
  return Array.from(map.values());
}

export function CartDrawer() {
  const {
    items,
    itemCount,
    subtotal,
    isOpen,
    isMutating,
    setDrawerOpen,
    updateQuantity,
    removeItem,
  } = useCart();

  const groups = groupByVendor(items);

  return (
    <Sheet open={isOpen} onOpenChange={setDrawerOpen}>
      <SheetContent className="flex w-full flex-col sm:max-w-md">
        <SheetHeader className="border-b border-border pb-4">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <ShoppingBag className="size-5 text-primary" />
            Shopping Cart
            <span className="text-sm font-normal text-muted-foreground tabular-nums">
              ({itemCount})
            </span>
          </SheetTitle>
          <SheetDescription>
            Items from multiple vendors are combined into one streamlined checkout.
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <ShoppingBag className="size-7" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground">
                Your cart is empty
              </p>
              <p className="text-sm text-muted-foreground">
                Explore curated products from verified marketplace vendors.
              </p>
            </div>
            <Button asChild onClick={() => setDrawerOpen(false)}>
              <Link href="/products">Browse catalog</Link>
            </Button>
          </div>
        ) : (
          <>
            <ScrollArea className="flex-1 -mx-4 px-4">
              <div className="space-y-6 py-4">
                {groups.map((group) => (
                  <div key={group.vendorId} className="space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <Store className="size-3.5 text-primary" />
                      <span>Sold by {group.vendorName}</span>
                    </div>

                    <div className="space-y-3">
                      {group.items.map((item) => {
                        const rawImg =
                          item.variant.images[0]?.url ??
                          item.variant.product.images[0]?.url ??
                          null;
                        const imageUrl = resolveMediaUrl(rawImg);
                        const available = getCartItemAvailableStock(item);
                        const isItemUnavailable =
                          item.variant.product.status !== 'published' ||
                          item.variant.product.vendor.status !== 'active';
                        const attrEntries = Object.entries(item.variant.attributes);

                        return (
                          <div
                            key={item.id}
                            className="flex gap-3 rounded-xl border border-border bg-card p-3"
                          >
                            <Link
                              href={`/product/${item.variant.product.id}`}
                              onClick={() => setDrawerOpen(false)}
                              className="relative size-18 shrink-0 overflow-hidden rounded-lg bg-muted"
                            >
                              {imageUrl ? (
                                <img
                                  src={imageUrl}
                                  alt={item.variant.product.title}
                                  className="size-full object-cover"
                                />
                              ) : (
                                <div className="flex size-full items-center justify-center text-muted-foreground">
                                  <ShoppingBag className="size-5" />
                                </div>
                              )}
                            </Link>

                            <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <Link
                                  href={`/product/${item.variant.product.id}`}
                                  onClick={() => setDrawerOpen(false)}
                                  className="line-clamp-2 text-sm font-medium text-foreground hover:text-primary"
                                >
                                  {item.variant.product.title}
                                </Link>
                                <button
                                  type="button"
                                  disabled={isMutating}
                                  onClick={() => void removeItem(item.id)}
                                  aria-label={`Remove ${item.variant.product.title}`}
                                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive disabled:opacity-50"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </div>

                              {isItemUnavailable ? (
                                <div>
                                  <Badge
                                    variant="destructive"
                                    className="text-[10px]"
                                  >
                                    Unavailable
                                  </Badge>
                                </div>
                              ) : null}

                              {attrEntries.length > 0 ? (
                                <p className="truncate text-xs text-muted-foreground">
                                  {attrEntries
                                    .map(([k, v]) => `${k}: ${String(v)}`)
                                    .join(' · ')}
                                </p>
                              ) : null}

                              <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-sm font-semibold text-foreground tabular-nums">
                                  {formatCurrency(item.variant.price)}
                                </span>

                                <div className="inline-flex items-center rounded-lg border border-border bg-background">
                                  <button
                                    type="button"
                                    disabled={
                                      isMutating ||
                                      isItemUnavailable ||
                                      item.quantity <= 1
                                    }
                                    onClick={() =>
                                      void updateQuantity(item.id, item.quantity - 1)
                                    }
                                    aria-label="Decrease quantity"
                                    className="flex size-7 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                                  >
                                    <Minus className="size-3" />
                                  </button>
                                  <span className="min-w-7 text-center text-xs font-medium tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isMutating || isItemUnavailable}
                                    onClick={() => {
                                      if (item.quantity >= available) {
                                        toast.error(
                                          available <= 0
                                            ? 'This item is currently out of stock.'
                                            : `Only ${available} left in stock.`
                                        );
                                        return;
                                      }
                                      void updateQuantity(item.id, item.quantity + 1);
                                    }}
                                    aria-label="Increase quantity"
                                    className="flex size-7 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                                  >
                                    <Plus className="size-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <Separator />

            <SheetFooter className="flex-col gap-3 pt-4 sm:flex-col">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-base font-bold text-foreground tabular-nums">
                  {formatCurrency(subtotal)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Shipping and vendor coupons are calculated at checkout.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  asChild
                  variant="outline"
                  onClick={() => setDrawerOpen(false)}
                >
                  <Link href="/cart">View Cart</Link>
                </Button>
                {getCartCheckoutBlockers(items).length > 0 ? (
                  <Button type="button" disabled>
                    Checkout
                    <ArrowRight className="size-4" />
                  </Button>
                ) : (
                  <Button asChild onClick={() => setDrawerOpen(false)}>
                    <Link href="/checkout">
                      Checkout
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                )}
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
