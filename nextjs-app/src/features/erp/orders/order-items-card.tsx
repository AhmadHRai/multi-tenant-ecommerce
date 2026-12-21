'use client';

import type { ReactElement } from 'react';
import Link from 'next/link';

import type { VendorOrder } from '@/features/erp/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

function formatCurrency(val: number | string | undefined): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number(val ?? 0));
}

export interface OrderItemsCardProps {
  readonly order: VendorOrder;
}

export function OrderItemsCard({ order }: OrderItemsCardProps): ReactElement {
  const items = order.items ?? [];
  const totalRevenue = items.reduce(
    (sum, item) => sum + Number(item.unitPriceAtPurchase) * item.quantity,
    0
  );
  const totalCost = items.reduce(
    (sum, item) => sum + Number(item.unitCostAtPurchase ?? 0) * item.quantity,
    0
  );
  const grossProfit = totalRevenue - totalCost;
  const marginPct = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="text-base">Line Items &amp; Margin</CardTitle>
        <CardDescription>
          Unit selling price, unit COGS, and gross margin per line
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product / SKU</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="text-right print:hidden">
                  Unit Cost
                </TableHead>
                <TableHead className="text-right print:hidden">
                  Margin
                </TableHead>
                <TableHead className="text-right">Line Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const price = Number(item.unitPriceAtPurchase);
                const cost = Number(item.unitCostAtPurchase ?? 0);
                const lineMargin =
                  price > 0 ? ((price - cost) / price) * 100 : 0;
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      {item.product?.id ? (
                        <Link
                          href={`/dashboard/products/${item.product.id}/edit`}
                          className="font-medium text-foreground hover:text-primary hover:underline print:no-underline"
                        >
                          {item.product.title}
                        </Link>
                      ) : (
                        <div className="font-medium text-foreground">
                          {item.product?.title ?? 'Product'}
                        </div>
                      )}
                      {item.variant?.sku ? (
                        <Link
                          href={`/dashboard/inventory?search=${encodeURIComponent(item.variant.sku)}`}
                          className="block font-mono text-xs text-muted-foreground hover:text-primary hover:underline print:no-underline"
                        >
                          {item.variant.sku}
                        </Link>
                      ) : (
                        <div className="font-mono text-xs text-muted-foreground">
                          —
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.quantity}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(price)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums print:hidden">
                      {formatCurrency(cost)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums print:hidden">
                      {lineMargin.toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatCurrency(price * item.quantity)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        <div className="space-y-1.5 border-t border-border p-4 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal</span>
            <span className="tabular-nums">
              {formatCurrency(order.subtotal)}
            </span>
          </div>
          {Number(order.discountAmount ?? 0) > 0 ? (
            <div className="flex justify-between text-muted-foreground">
              <span>Discount</span>
              <span className="tabular-nums">
                -{formatCurrency(order.discountAmount)}
              </span>
            </div>
          ) : null}
          <div className="flex justify-between text-muted-foreground">
            <span>Shipping</span>
            <span className="tabular-nums">
              {formatCurrency(order.shippingFee ?? 0)}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 font-semibold text-foreground">
            <span>Total</span>
            <span className="tabular-nums">{formatCurrency(order.total)}</span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground print:hidden">
            <span>Estimated Gross Profit ({marginPct.toFixed(1)}%)</span>
            <span className="tabular-nums">{formatCurrency(grossProfit)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
