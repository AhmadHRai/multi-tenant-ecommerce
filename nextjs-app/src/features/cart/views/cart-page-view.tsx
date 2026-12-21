'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { useCart } from '@/features/cart/cart-context';
import { getCartItemAvailableStock } from '@/features/cart/types';
import {
  getCartCheckoutBlockers,
  hasPriceChanged,
} from '@/features/cart/utils';
import { formatCurrency, toDecimalNumber } from '@/shared/lib/format';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Separator } from '@/shared/ui/separator';

export function CartPageView() {
  const {
    items,
    vendorGroups,
    appliedCoupons,
    totals,
    isMutating,
    updateQuantity,
    removeItem,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [couponInputs, setCouponInputs] = useState<Record<string, string>>({});
  const blockers = getCartCheckoutBlockers(items);
  const canCheckout = items.length > 0 && blockers.length === 0;

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center justify-center gap-5 px-4 py-20 text-center">
        <div className="flex size-20 items-center justify-center rounded-3xl bg-muted text-muted-foreground">
          <ShoppingBag className="size-9" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Your cart is empty
          </h1>
          <p className="text-sm text-muted-foreground">
            Discover products from verified multi-vendor stores and add them to your cart.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/products">
            Browse Products
            <ArrowRight className="ml-2 size-4" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Shopping Cart
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {totals.itemCount} {totals.itemCount === 1 ? 'item' : 'items'} across{' '}
            {vendorGroups.length} {vendorGroups.length === 1 ? 'vendor' : 'vendors'}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/products">Continue Shopping</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {vendorGroups.map((group) => {
            const appliedCoupon = appliedCoupons[group.vendor.id];
            const couponCodeValue = couponInputs[group.vendor.id] ?? '';

            return (
              <Card key={group.vendor.id} className="overflow-hidden">
                <CardHeader className="border-b border-border bg-muted/30 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Store className="size-4 text-primary" />
                      <CardTitle className="text-base">
                        Sold by{' '}
                        <Link
                          href={`/products?vendor=${group.vendor.slug}`}
                          className="text-primary hover:underline"
                        >
                          {group.vendor.name}
                        </Link>
                      </CardTitle>
                    </div>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      Shipping: {formatCurrency(group.shippingFee)}
                    </span>
                  </div>

                  {!group.isVendorActive && (
                    <div
                      role="alert"
                      className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                    >
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                      <span>
                        <strong>{group.vendor.name}</strong> is currently suspended or
                        inactive. Remove their items to proceed with checkout.
                      </span>
                    </div>
                  )}
                </CardHeader>

                <CardContent className="divide-y divide-border p-0">
                  {group.items.map((item) => {
                    const available = getCartItemAvailableStock(item);
                    const priceChanged = hasPriceChanged(item);
                    const currentPrice = toDecimalNumber(item.variant.price);
                    const priceAtAdd = toDecimalNumber(item.priceAtAdd);
                    const rawImg =
                      item.variant.images[0]?.url ??
                      item.variant.product.images[0]?.url ??
                      null;
                    const imageUrl = resolveMediaUrl(rawImg);
                    const attrEntries = Object.entries(item.variant.attributes);

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex gap-4">
                          <Link
                            href={`/product/${item.variant.product.id}`}
                            className="size-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
                          >
                            {imageUrl ? (
                              <img
                                src={imageUrl}
                                alt={item.variant.product.title}
                                className="size-full object-cover"
                              />
                            ) : (
                              <div className="flex size-full items-center justify-center text-xs text-muted-foreground">
                                No image
                              </div>
                            )}
                          </Link>

                          <div className="space-y-1.5">
                            <Link
                              href={`/product/${item.variant.product.id}`}
                              className="font-medium text-foreground hover:text-primary hover:underline"
                            >
                              {item.variant.product.title}
                            </Link>

                            {attrEntries.length > 0 && (
                              <p className="text-xs text-muted-foreground">
                                {attrEntries.map(([k, v]) => `${k}: ${v}`).join(' · ')}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-foreground tabular-nums">
                                {formatCurrency(currentPrice)}
                              </span>
                              {priceChanged && (
                                <Badge variant="secondary" className="text-[11px]">
                                  Price changed since added (was{' '}
                                  {formatCurrency(priceAtAdd)})
                                </Badge>
                              )}
                              {item.variant.product.status !== 'published' ||
                              item.variant.product.vendor.status !== 'active' ? (
                                <Badge variant="destructive" className="text-[11px]">
                                  Unavailable
                                </Badge>
                              ) : available <= 0 ? (
                                <Badge variant="destructive" className="text-[11px]">
                                  Out of stock
                                </Badge>
                              ) : available <= 5 ? (
                                <Badge variant="secondary" className="text-[11px]">
                                  Only {available} left
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 sm:justify-end">
                          <div className="flex items-center rounded-lg border border-border bg-background">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 rounded-r-none"
                              disabled={
                                isMutating ||
                                item.quantity <= 1 ||
                                item.variant.product.status !== 'published' ||
                                item.variant.product.vendor.status !== 'active'
                              }
                              aria-label={`Decrease quantity of ${item.variant.product.title}`}
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            >
                              <Minus className="size-3.5" />
                            </Button>
                            <span className="w-9 text-center text-sm font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 rounded-l-none"
                              disabled={
                                isMutating ||
                                item.variant.product.status !== 'published' ||
                                item.variant.product.vendor.status !== 'active'
                              }
                              aria-label={`Increase quantity of ${item.variant.product.title}`}
                              onClick={() => {
                                if (item.quantity >= available) {
                                  toast.warning(`Only ${available} left in stock`);
                                  return;
                                }
                                void updateQuantity(item.id, item.quantity + 1);
                              }}
                            >
                              <Plus className="size-3.5" />
                            </Button>
                          </div>

                          <div className="w-24 text-right text-sm font-semibold tabular-nums">
                            {formatCurrency(currentPrice * item.quantity)}
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-destructive"
                            disabled={isMutating}
                            aria-label={`Remove ${item.variant.product.title}`}
                            onClick={() => removeItem(item.id)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>

                <CardFooter className="flex flex-col gap-3 border-t border-border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex w-full max-w-sm items-center gap-2">
                    {appliedCoupon ? (
                      <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
                        <Tag className="size-3.5" />
                        <span>
                          {appliedCoupon.code} (-{formatCurrency(group.discountAmount)})
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCoupon(group.vendor.id)}
                          aria-label={`Remove coupon ${appliedCoupon.code}`}
                          className="ml-1 rounded p-0.5 hover:bg-primary/20"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <Input
                          value={couponCodeValue}
                          disabled={!group.isVendorActive}
                          onChange={(e) =>
                            setCouponInputs((prev) => ({
                              ...prev,
                              [group.vendor.id]: e.target.value,
                            }))
                          }
                          placeholder={`Coupon for ${group.vendor.name}`}
                          className="h-9 text-xs"
                          aria-label={`Coupon code for ${group.vendor.name}`}
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={
                            !group.isVendorActive ||
                            isMutating ||
                            !couponCodeValue.trim()
                          }
                          onClick={async () => {
                            const ok = await applyCoupon(
                              group.vendor.id,
                              couponCodeValue
                            );
                            if (ok) {
                              setCouponInputs((prev) => ({
                                ...prev,
                                [group.vendor.id]: '',
                              }));
                            }
                          }}
                        >
                          Apply
                        </Button>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-sm tabular-nums">
                    <span className="text-muted-foreground">
                      Vendor Subtotal:{' '}
                      <strong className="text-foreground">
                        {formatCurrency(group.subtotal)}
                      </strong>
                    </span>
                    <span className="text-muted-foreground">
                      Total:{' '}
                      <strong className="text-foreground">
                        {formatCurrency(group.total)}
                      </strong>
                    </span>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>

        <aside className="lg:col-span-4">
          <Card className="sticky top-24">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Items Subtotal</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(totals.subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Shipping ({vendorGroups.length}{' '}
                  {vendorGroups.length === 1 ? 'vendor' : 'vendors'})
                </span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(totals.shippingTotal)}
                </span>
              </div>
              {totals.discountTotal > 0 && (
                <div className="flex justify-between text-primary">
                  <span>Coupon Discounts</span>
                  <span className="font-medium tabular-nums">
                    -{formatCurrency(totals.discountTotal)}
                  </span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-base font-bold">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatCurrency(totals.grandTotal)}</span>
              </div>

              {blockers.length > 0 && (
                <div
                  role="alert"
                  className="mt-4 space-y-1.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                >
                  <p className="font-semibold">Cannot proceed to checkout:</p>
                  <ul className="list-disc space-y-1 pl-4">
                    {blockers.map((blocker) => (
                      <li key={`${blocker.type}-${blocker.itemId}`}>
                        {blocker.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
            <CardFooter>
              {canCheckout ? (
                <Button asChild size="lg" className="w-full">
                  <Link href="/checkout">
                    Proceed to Checkout
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
              ) : (
                <Button size="lg" className="w-full" disabled>
                  Proceed to Checkout
                </Button>
              )}
            </CardFooter>
          </Card>
        </aside>
      </div>
    </div>
  );
}
