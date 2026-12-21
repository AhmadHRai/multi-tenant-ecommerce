'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Store,
  Tag,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { useCart } from '@/features/cart/cart-context';
import { getCartCheckoutBlockers } from '@/features/cart/utils';
import {
  createAddressAction,
  placeOrderAction,
} from '@/features/checkout/actions';
import type { AddressItem } from '@/features/checkout/types';
import { formatCurrency, toDecimalNumber } from '@/shared/lib/format';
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
import { Label } from '@/shared/ui/label';
import { Separator } from '@/shared/ui/separator';

const addressSchema = z.object({
  label: z.string().min(1, 'Label is required (e.g. Home, Work)'),
  fullName: z.string().min(2, 'Full name is required'),
  phone: z.string().min(6, 'Phone number is required'),
  line1: z.string().min(3, 'Street address is required'),
  line2: z.string().optional(),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State / Region is required'),
  postalCode: z.string().min(3, 'Postal code is required'),
  country: z.string().min(2, 'Country is required'),
});

type AddressFormValues = z.infer<typeof addressSchema>;

export interface CheckoutViewProps {
  readonly initialAddresses: readonly AddressItem[];
}

export function CheckoutView({ initialAddresses }: CheckoutViewProps) {
  const router = useRouter();
  const {
    items,
    vendorGroups,
    appliedCoupons,
    totals,
    clearCoupons,
    refreshCart,
  } = useCart();

  const [addresses, setAddresses] = useState<readonly AddressItem[]>(initialAddresses);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(() => {
    const def = initialAddresses.find((a) => a.isDefault);
    return def?.id ?? initialAddresses[0]?.id ?? '';
  });
  const [showNewAddressForm, setShowNewAddressForm] = useState(
    initialAddresses.length === 0
  );
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'mock'>('cod');
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);

  const blockers = getCartCheckoutBlockers(items);
  const couponCodes = useMemo(() => {
    const activeVendorIds = new Set(vendorGroups.map((g) => g.vendor.id));
    return Object.values(appliedCoupons)
      .filter((c) => activeVendorIds.has(c.vendorId))
      .map((c) => c.code)
      .sort();
  }, [appliedCoupons, vendorGroups]);

  // Stable Idempotency-Key per checkout attempt; regenerates only when cart, address, or coupons change
  const attemptFingerprint = useMemo(() => {
    const itemSig = items
      .map((i) => `${i.productVariantId}:${i.quantity}`)
      .sort()
      .join('|');
    return `${selectedAddressId}::${paymentMethod}::${couponCodes.join(',')}::${itemSig}`;
  }, [items, selectedAddressId, paymentMethod, couponCodes]);

  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  function getIdempotencyKey(): string {
    if (
      !idempotencyRef.current ||
      idempotencyRef.current.fingerprint !== attemptFingerprint
    ) {
      idempotencyRef.current = {
        fingerprint: attemptFingerprint,
        key: crypto.randomUUID(),
      };
    }
    return idempotencyRef.current.key;
  }

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting: isSavingAddress },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: 'Home',
      fullName: '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'US',
    },
  });

  const handleSaveAddress = handleSubmit(async (values) => {
    const result = await createAddressAction({
      ...values,
      isDefault: addresses.length === 0,
    });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setAddresses((prev) => [...prev, result.data]);
    setSelectedAddressId(result.data.id);
    setShowNewAddressForm(false);
    reset();
    toast.success('Shipping address saved');
  });

  async function handlePlaceOrder() {
    if (isPlacingOrder || blockers.length > 0 || !selectedAddressId) return;
    setIsPlacingOrder(true);
    try {
      const result = await placeOrderAction({
        addressId: selectedAddressId,
        couponCodes,
        idempotencyKey: getIdempotencyKey(),
        paymentMethod,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      clearCoupons();
      await refreshCart();
      toast.success('Order placed successfully!');
      router.push(
        `/order-completed?sessionId=${encodeURIComponent(result.data.checkoutSessionId)}`
      );
    } finally {
      setIsPlacingOrder(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-foreground">Your cart is empty</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Add items to your cart before proceeding to checkout.
        </p>
        <Button asChild className="mt-6">
          <Link href="/products">Browse Products</Link>
        </Button>
      </div>
    );
  }

  const canSubmit =
    Boolean(selectedAddressId) && blockers.length === 0 && !isPlacingOrder;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Checkout
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Complete your multi-vendor order in one unified payment.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Shipping Address Section */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-lg">
                <MapPin className="size-5 text-primary" />
                Shipping Address
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowNewAddressForm((v) => !v)}
              >
                <Plus className="mr-1.5 size-3.5" />
                {showNewAddressForm ? 'Cancel' : 'Add New Address'}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {addresses.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {addresses.map((addr) => {
                    const isSelected = addr.id === selectedAddressId;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => setSelectedAddressId(addr.id)}
                        className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                          isSelected
                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                            : 'border-border bg-card hover:border-primary/40'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="font-semibold text-foreground">
                            {addr.label}
                          </span>
                          {isSelected && (
                            <CheckCircle2 className="size-4 text-primary" />
                          )}
                        </div>
                        <p className="mt-1 text-sm text-foreground">{addr.fullName}</p>
                        <p className="text-xs text-muted-foreground">
                          {addr.line1}
                          {addr.line2 ? `, ${addr.line2}` : ''}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {addr.phone}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {showNewAddressForm && (
                <form
                  onSubmit={handleSaveAddress}
                  className="space-y-4 rounded-xl border border-border bg-muted/20 p-4"
                >
                  <h3 className="text-sm font-semibold text-foreground">
                    New Shipping Address
                  </h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-label">Label</Label>
                      <Input id="addr-label" {...register('label')} />
                      {errors.label && (
                        <p className="text-xs text-destructive">
                          {errors.label.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-fullName">Full Name</Label>
                      <Input id="addr-fullName" {...register('fullName')} />
                      {errors.fullName && (
                        <p className="text-xs text-destructive">
                          {errors.fullName.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-phone">Phone</Label>
                      <Input id="addr-phone" {...register('phone')} />
                      {errors.phone && (
                        <p className="text-xs text-destructive">
                          {errors.phone.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-line1">Address Line 1</Label>
                      <Input id="addr-line1" {...register('line1')} />
                      {errors.line1 && (
                        <p className="text-xs text-destructive">
                          {errors.line1.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-line2">Address Line 2 (Optional)</Label>
                      <Input id="addr-line2" {...register('line2')} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-city">City</Label>
                      <Input id="addr-city" {...register('city')} />
                      {errors.city && (
                        <p className="text-xs text-destructive">
                          {errors.city.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-state">State / Region</Label>
                      <Input id="addr-state" {...register('state')} />
                      {errors.state && (
                        <p className="text-xs text-destructive">
                          {errors.state.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-postalCode">Postal Code</Label>
                      <Input id="addr-postalCode" {...register('postalCode')} />
                      {errors.postalCode && (
                        <p className="text-xs text-destructive">
                          {errors.postalCode.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-country">Country</Label>
                      <Input id="addr-country" {...register('country')} />
                      {errors.country && (
                        <p className="text-xs text-destructive">
                          {errors.country.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" disabled={isSavingAddress}>
                      {isSavingAddress && (
                        <Loader2 className="mr-2 size-4 animate-spin" />
                      )}
                      Save Address
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Per-Vendor Order Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Store className="size-5 text-primary" />
                Order Breakdown ({vendorGroups.length}{' '}
                {vendorGroups.length === 1 ? 'Vendor' : 'Vendors'})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {vendorGroups.map((group) => {
                const coupon = appliedCoupons[group.vendor.id];
                return (
                  <div
                    key={group.vendor.id}
                    className="rounded-xl border border-border p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-semibold text-foreground">
                        {group.vendor.name}
                      </span>
                      <Badge variant="outline" className="tabular-nums">
                        Shipping: {formatCurrency(group.shippingFee)}
                      </Badge>
                    </div>

                    <div className="space-y-2 text-sm">
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="text-muted-foreground">
                            {item.variant.product.title} × {item.quantity}
                          </span>
                          <span className="font-medium tabular-nums">
                            {formatCurrency(
                              toDecimalNumber(item.variant.price) * item.quantity
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                    {coupon && (
                      <div className="mt-3 flex items-center justify-between text-xs text-primary">
                        <span className="flex items-center gap-1">
                          <Tag className="size-3.5" />
                          Coupon {coupon.code}
                        </span>
                        <span className="tabular-nums">
                          -{formatCurrency(group.discountAmount)}
                        </span>
                      </div>
                    )}

                    <Separator className="my-3" />
                    <div className="flex justify-between text-sm font-semibold">
                      <span>Vendor Total</span>
                      <span className="tabular-nums">
                        {formatCurrency(group.total)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Summary & Place Order */}
        <aside className="lg:col-span-4">
          <Card className="sticky top-24">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="size-5 text-primary" />
                Payment & Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Items Subtotal</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(totals.subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Shipping Total</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(totals.shippingTotal)}
                </span>
              </div>
              {totals.discountTotal > 0 && (
                <div className="flex justify-between text-primary">
                  <span>Discounts</span>
                  <span className="font-medium tabular-nums">
                    -{formatCurrency(totals.discountTotal)}
                  </span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-base font-bold">
                <span>Grand Total</span>
                <span className="tabular-nums">
                  {formatCurrency(totals.grandTotal)}
                </span>
              </div>

              {blockers.length > 0 && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Some items in your cart need attention.{' '}
                    <Link href="/cart" className="underline">
                      Return to cart
                    </Link>
                  </span>
                </div>
              )}

              <div className="space-y-2 pt-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  Payment Method
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-primary bg-primary/5 text-foreground ring-1 ring-primary'
                        : 'border-border bg-card text-muted-foreground hover:border-primary/40'
                    }`}
                  >
                    Cash on Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('mock')}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      paymentMethod === 'mock'
                        ? 'border-primary bg-primary/5 text-foreground ring-1 ring-primary'
                        : 'border-border bg-card text-muted-foreground hover:border-primary/40'
                    }`}
                  >
                    Mock Payment
                  </button>
                </div>
              </div>

              <div className="mt-2 flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 shrink-0 text-primary" />
                <span>
                  {paymentMethod === 'cod'
                    ? 'Pay with cash upon delivery. Protected with idempotency safeguards.'
                    : 'Test payment mode: orders are marked paid immediately with idempotency protection.'}
                </span>
              </div>
            </CardContent>
            <CardFooter>
              <Button
                type="button"
                size="lg"
                className="w-full"
                disabled={!canSubmit}
                onClick={handlePlaceOrder}
              >
                {isPlacingOrder && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                Place Order ({formatCurrency(totals.grandTotal)})
              </Button>
            </CardFooter>
          </Card>
        </aside>
      </div>
    </div>
  );
}
