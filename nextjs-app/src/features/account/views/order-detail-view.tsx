'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Package,
  RotateCcw,
  Store,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';

import { requestOrderReturnAction } from '@/features/account/actions';
import type {
  BuyerOrderDetail,
  BuyerShippingAddressSnapshot,
} from '@/features/account/types';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Separator } from '@/shared/ui/separator';
import { StatusBadge } from '@/shared/ui/status-badge';

export interface OrderDetailViewProps {
  readonly order: BuyerOrderDetail;
}

function formatCurrency(value: string | number): string {
  const num = typeof value === 'number' ? value : Number(value);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number.isFinite(num) ? num : 0);
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function resolveShippingSnapshot(
  order: BuyerOrderDetail
): BuyerShippingAddressSnapshot | null {
  if (order.shippingAddressSnapshot) {
    return order.shippingAddressSnapshot;
  }
  if (order.shippingAddress) {
    return order.shippingAddress;
  }
  if (order.shippingLine1 || order.shippingFullName) {
    return {
      fullName: order.shippingFullName,
      phone: order.shippingPhone,
      line1: order.shippingLine1,
      line2: order.shippingLine2,
      city: order.shippingCity,
      state: order.shippingState,
      postalCode: order.shippingPostalCode,
      country: order.shippingCountry,
    };
  }
  return null;
}

export function OrderDetailView({ order: initialOrder }: OrderDetailViewProps) {
  const router = useRouter();
  const [prevInitialOrder, setPrevInitialOrder] =
    useState<BuyerOrderDetail>(initialOrder);
  const [order, setOrder] = useState<BuyerOrderDetail>(initialOrder);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [isSubmittingReturn, startReturn] = useTransition();

  if (initialOrder !== prevInitialOrder) {
    setPrevInitialOrder(initialOrder);
    setOrder(initialOrder);
  }

  const canRequestReturn = order.status.toLowerCase() === 'delivered';
  const shipping = resolveShippingSnapshot(order);
  const items = order.items ?? [];
  const history = [...(order.statusHistory ?? [])].sort((a, b) => {
    const tA = new Date(a.changedAt ?? a.createdAt ?? 0).getTime();
    const tB = new Date(b.changedAt ?? b.createdAt ?? 0).getTime();
    return tA - tB;
  });
  const shipments = order.shipments ?? [];

  function handleOpenReturnDialog() {
    setIdempotencyKey((prev) => prev ?? crypto.randomUUID());
    setReturnDialogOpen(true);
  }

  function handleConfirmReturn() {
    const key = idempotencyKey ?? crypto.randomUUID();
    if (!idempotencyKey) {
      setIdempotencyKey(key);
    }

    startReturn(async () => {
      const result = await requestOrderReturnAction({
        orderId: order.id,
        idempotencyKey: key,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      setIdempotencyKey(null);
      setOrder((prev) => ({
        ...prev,
        status: 'return_requested',
        statusHistory: [
          ...(prev.statusHistory ?? []),
          {
            id: `local-${Date.now()}`,
            status: 'return_requested',
            changedAt: new Date().toISOString(),
          },
        ],
      }));
      setReturnDialogOpen(false);
      toast.success('Return request submitted.');
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="space-y-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
          <Link href="/account/orders">
            <ArrowLeft className="size-4" />
            <span>Back to Orders</span>
          </Link>
        </Button>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Order #{order.id.slice(0, 8).toUpperCase()}
              </h1>
              <StatusBadge status={order.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>Placed {formatDateTime(order.createdAt)}</span>
              {order.vendor ? (
                <Badge variant="secondary" className="gap-1 text-xs">
                  <Store className="size-3 text-primary" />
                  <span>{order.vendor.name}</span>
                </Badge>
              ) : null}
              <span className="capitalize">
                Payment: {order.paymentStatus.replace(/_/g, ' ')}
              </span>
            </div>
          </div>

          {canRequestReturn ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleOpenReturnDialog}
              className="gap-2 self-start sm:self-auto"
            >
              <RotateCcw className="size-4" />
              <span>Request Return</span>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Items + Shipments + Timeline */}
        <div className="space-y-6 lg:col-span-2">
          {/* Items */}
          <Card className="rounded-2xl border-border bg-card">
            <CardHeader className="border-b border-border/60 pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Package className="size-4 text-primary" />
                Order Items ({items.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/60 p-0">
              {items.map((item) => {
                const variant = item.productVariant;
                const product = variant?.product;
                const rawImg =
                  variant?.images?.[0]?.url ??
                  product?.images?.[0]?.url ??
                  null;
                const imageUrl = resolveMediaUrl(rawImg);
                const unitPrice = Number(item.unitPriceAtPurchase) || 0;
                const lineTotal = unitPrice * item.quantity;
                const attrEntries = variant?.attributes
                  ? Object.entries(variant.attributes)
                  : [];

                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-4 p-4 sm:p-5"
                  >
                    <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={product?.title ?? 'Product'}
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center text-muted-foreground">
                          <Package className="size-6 opacity-40" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      {product ? (
                        <Link
                          href={`/product/${product.id}`}
                          className="line-clamp-2 text-sm font-semibold text-foreground hover:text-primary"
                        >
                          {product.title}
                        </Link>
                      ) : (
                        <p className="text-sm font-semibold text-foreground">
                          Product Variant
                        </p>
                      )}

                      {attrEntries.length > 0 ? (
                        <p className="text-xs text-muted-foreground">
                          {attrEntries
                            .map(([k, v]) => `${k}: ${String(v)}`)
                            .join(' · ')}
                        </p>
                      ) : null}

                      {variant?.sku ? (
                        <p className="font-mono text-[11px] text-muted-foreground">
                          SKU: {variant.sku}
                        </p>
                      ) : null}

                      <p className="text-xs text-muted-foreground tabular-nums">
                        Qty {item.quantity} × {formatCurrency(unitPrice)}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold text-foreground tabular-nums">
                        {formatCurrency(lineTotal)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Shipments */}
          {shipments.length > 0 ? (
            <Card className="rounded-2xl border-border bg-card">
              <CardHeader className="border-b border-border/60 pb-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Truck className="size-4 text-primary" />
                  Shipment & Tracking
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                {shipments.map((shipment) => (
                  <div
                    key={shipment.id}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-muted/30 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {shipment.carrier}
                        </span>
                        {shipment.status ? (
                          <StatusBadge status={shipment.status} />
                        ) : null}
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">
                        Tracking #: {shipment.trackingNumber}
                      </p>
                    </div>
                    <div className="text-xs text-muted-foreground sm:text-right">
                      {shipment.shippedAt ? (
                        <p>Shipped: {formatDateTime(shipment.shippedAt)}</p>
                      ) : null}
                      {shipment.deliveredAt ? (
                        <p>
                          Delivered: {formatDateTime(shipment.deliveredAt)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* Status History Timeline */}
          <Card className="rounded-2xl border-border bg-card">
            <CardHeader className="border-b border-border/60 pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="size-4 text-primary" />
                Order Timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Status history will appear as your order progresses.
                </p>
              ) : (
                <ol className="relative space-y-5 border-l border-border pl-6">
                  {history.map((entry, idx) => {
                    const isLatest = idx === history.length - 1;
                    const timestamp = entry.changedAt ?? entry.createdAt;
                    return (
                      <li key={entry.id} className="relative">
                        <span
                          className="absolute -left-[31px] top-0.5 flex size-4 items-center justify-center rounded-full bg-background"
                          aria-hidden="true"
                        >
                          <CheckCircle2
                            className={
                              isLatest
                                ? 'size-4 text-primary'
                                : 'size-3.5 text-muted-foreground'
                            }
                          />
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={entry.status} />
                          {timestamp ? (
                            <span className="text-xs text-muted-foreground">
                              {formatDateTime(timestamp)}
                            </span>
                          ) : null}
                        </div>
                        {entry.note ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {entry.note}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Summary & Shipping Address */}
        <div className="space-y-6">
          <Card className="rounded-2xl border-border bg-card">
            <CardHeader className="border-b border-border/60 pb-4">
              <CardTitle className="text-base">Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-4 text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  {formatCurrency(order.subtotal)}
                </span>
              </div>
              {Number(order.discountAmount) > 0 ? (
                <div className="flex items-center justify-between text-primary">
                  <span>Discount</span>
                  <span className="tabular-nums">
                    -{formatCurrency(order.discountAmount)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Shipping</span>
                <span className="tabular-nums">
                  {formatCurrency(order.shippingFee)}
                </span>
              </div>
              <Separator className="my-2" />
              <div className="flex items-center justify-between text-base font-bold text-foreground">
                <span>Total</span>
                <span className="tabular-nums">
                  {formatCurrency(order.total)}
                </span>
              </div>
            </CardContent>
          </Card>

          {shipping ? (
            <Card className="rounded-2xl border-border bg-card">
              <CardHeader className="border-b border-border/60 pb-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="size-4 text-primary" />
                  Shipping Address
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 pt-4 text-sm">
                {shipping.label ? (
                  <Badge variant="outline" className="mb-1 text-xs">
                    {shipping.label}
                  </Badge>
                ) : null}
                {shipping.fullName ? (
                  <p className="font-semibold text-foreground">
                    {shipping.fullName}
                  </p>
                ) : null}
                {shipping.line1 ? (
                  <p className="text-muted-foreground">{shipping.line1}</p>
                ) : null}
                {shipping.line2 ? (
                  <p className="text-muted-foreground">{shipping.line2}</p>
                ) : null}
                <p className="text-muted-foreground">
                  {[shipping.city, shipping.state, shipping.postalCode]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                {shipping.country ? (
                  <p className="text-muted-foreground">{shipping.country}</p>
                ) : null}
                {shipping.phone ? (
                  <p className="pt-1 text-xs text-muted-foreground">
                    {shipping.phone}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      {/* Request Return Dialog */}
      <Dialog open={returnDialogOpen} onOpenChange={setReturnDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a Return</DialogTitle>
            <DialogDescription>
              Submit a return request for Order #
              {order.id.slice(0, 8).toUpperCase()}. The vendor will review your
              request and notify you once approved.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmittingReturn}
              onClick={() => setReturnDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isSubmittingReturn}
              onClick={handleConfirmReturn}
              className="gap-2"
            >
              {isSubmittingReturn ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RotateCcw className="size-4" />
              )}
              <span>Confirm Return Request</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
