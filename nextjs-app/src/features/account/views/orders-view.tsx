'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Package,
  Store,
} from 'lucide-react';

import type { BuyerOrderListItem } from '@/features/account/types';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageHeader } from '@/shared/ui/page-header';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';

export interface OrdersViewProps {
  readonly orders: readonly BuyerOrderListItem[];
}

const PAGE_SIZE = 10;

type OrderFilter = 'all' | 'active' | 'delivered' | 'returns';

const ACTIVE_STATUSES = new Set([
  'pending',
  'confirmed',
  'processing',
  'packed',
  'shipped',
]);

const RETURN_STATUSES = new Set([
  'return_requested',
  'return_approved',
  'return_rejected',
  'refunded',
  'cancelled',
]);

function formatCurrency(value: string | number): string {
  const num = typeof value === 'number' ? value : Number(value);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number.isFinite(num) ? num : 0);
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function OrdersView({ orders }: OrdersViewProps) {
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'active') {
      return orders.filter((order) =>
        ACTIVE_STATUSES.has(order.status.toLowerCase())
      );
    }
    if (filter === 'delivered') {
      return orders.filter(
        (order) => order.status.toLowerCase() === 'delivered'
      );
    }
    return orders.filter((order) =>
      RETURN_STATUSES.has(order.status.toLowerCase())
    );
  }, [orders, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  function handleFilterChange(value: string) {
    if (
      value === 'all' ||
      value === 'active' ||
      value === 'delivered' ||
      value === 'returns'
    ) {
      setFilter(value);
      setPage(1);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders & Returns"
        description="Track your multi-vendor orders, view shipment tracking, and request returns."
      />

      <Tabs value={filter} onValueChange={handleFilterChange}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="all">All ({orders.length})</TabsTrigger>
          <TabsTrigger value="active">In Progress</TabsTrigger>
          <TabsTrigger value="delivered">Delivered</TabsTrigger>
          <TabsTrigger value="returns">Returns & Cancelled</TabsTrigger>
        </TabsList>
      </Tabs>

      {paginated.length === 0 ? (
        <EmptyState
          icon={<Package className="size-6" />}
          title={
            orders.length === 0
              ? 'No orders yet'
              : 'No orders match this filter'
          }
          description={
            orders.length === 0
              ? 'Once you place an order, you can track fulfillment and request returns right here.'
              : 'Try switching to another tab to see your other orders.'
          }
          action={
            orders.length === 0 ? (
              <Button asChild>
                <Link href="/products">Start Shopping</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {paginated.map((order) => {
              const itemCount =
                order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

              return (
                <article
                  key={order.id}
                  className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/30 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                >
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </span>
                      <StatusBadge status={order.status} />
                      <Badge variant="secondary" className="gap-1 text-xs">
                        <Store className="size-3 text-primary" />
                        <span>{order.vendor?.name ?? 'Vendor Store'}</span>
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>Placed {formatDate(order.createdAt)}</span>
                      {itemCount > 0 ? (
                        <span className="tabular-nums">
                          {itemCount} {itemCount === 1 ? 'item' : 'items'}
                        </span>
                      ) : null}
                      <span className="capitalize">
                        Payment: {order.paymentStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-muted-foreground">Total</p>
                      <p className="text-base font-bold text-foreground tabular-nums">
                        {formatCurrency(order.total)}
                      </p>
                    </div>

                    <Button asChild variant="outline" size="sm">
                      <Link href={`/account/orders/${order.id}`}>
                        View Details
                      </Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border pt-4">
              <p className="text-xs text-muted-foreground tabular-nums">
                Page {safePage} of {totalPages} ({filtered.length} orders)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="gap-1"
                >
                  <ChevronLeft className="size-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
