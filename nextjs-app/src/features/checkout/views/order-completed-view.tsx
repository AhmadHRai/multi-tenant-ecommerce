import Link from 'next/link';
import { ArrowRight, CheckCircle2, Package, Store } from 'lucide-react';

import type { CheckoutOrderSummary } from '@/features/checkout/types';
import { formatCurrency } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { Separator } from '@/shared/ui/separator';

export interface OrderCompletedViewProps {
  readonly sessionId: string;
  readonly orders: readonly CheckoutOrderSummary[];
}

export function OrderCompletedView({
  sessionId,
  orders,
}: OrderCompletedViewProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <CheckCircle2 className="size-9" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Order Confirmed!
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Thank you for your purchase. Your checkout session{' '}
          <span className="font-mono text-xs text-foreground">{sessionId}</span> has
          been split into {orders.length}{' '}
          {orders.length === 1 ? 'vendor order' : 'vendor orders'}.
        </p>
      </div>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Your order was placed. View your full order history in your account.
          </CardContent>
          <CardFooter className="justify-center gap-3">
            <Button asChild>
              <Link href="/account/orders">View My Orders</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/products">Continue Shopping</Link>
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div className="flex items-center gap-2">
                  <Store className="size-4 text-primary" />
                  <CardTitle className="text-base">
                    {order.vendor?.name ?? `Vendor ${order.vendorId.slice(0, 8)}`}
                  </CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="capitalize">
                    {order.status}
                  </Badge>
                  <Badge variant="outline" className="capitalize">
                    {order.paymentStatus}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Order ID</span>
                  <span className="font-mono text-foreground">{order.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">
                    {formatCurrency(order.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Shipping</span>
                  <span className="tabular-nums">
                    {formatCurrency(order.shippingFee)}
                  </span>
                </div>
                {Number(order.discountAmount) > 0 && (
                  <div className="flex justify-between text-primary">
                    <span>Discount</span>
                    <span className="tabular-nums">
                      -{formatCurrency(order.discountAmount)}
                    </span>
                  </div>
                )}
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Order Total</span>
                  <span className="tabular-nums">{formatCurrency(order.total)}</span>
                </div>
              </CardContent>
              <CardFooter className="justify-end border-t border-border bg-muted/20 py-3">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/account/orders/${order.id}`}>
                    <Package className="mr-1.5 size-3.5" />
                    Track Order
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}

          <div className="flex flex-wrap justify-center gap-3 pt-4">
            <Button asChild>
              <Link href="/account/orders">View All Orders</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/products">
                Continue Shopping
                <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
