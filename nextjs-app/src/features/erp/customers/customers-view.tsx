'use client';

import { useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { ExternalLink, History, Loader2, UserRound } from 'lucide-react';
import { toast } from 'sonner';

import type { PaginatedResponse } from '@/features/erp/types';
import type {
  CustomerOrderSummary,
  VendorCustomerSummary,
} from '@/features/erp/customers/types';
import { fetchCustomerOrdersAction } from '@/features/erp/customers/actions';
import { Button } from '@/shared/ui/button';
import { DataTable } from '@/shared/ui/data-table';
import { PageHeader } from '@/shared/ui/page-header';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/ui/sheet';
import { StatusBadge } from '@/shared/ui/status-badge';
import { formatCurrency, formatDate } from '@/shared/lib/format';

interface CustomersViewProps {
  readonly vendorId: string;
  readonly customers: PaginatedResponse<VendorCustomerSummary>;
}

export function CustomersView({ vendorId, customers }: CustomersViewProps) {
  const [selected, setSelected] = useState<VendorCustomerSummary | null>(null);
  const [orders, setOrders] = useState<readonly CustomerOrderSummary[]>([]);
  const [isLoadingOrders, startTransition] = useTransition();
  const requestIdRef = useRef(0);

  const openHistory = (customer: VendorCustomerSummary): void => {
    const reqId = ++requestIdRef.current;
    setSelected(customer);
    setOrders([]);
    startTransition(async () => {
      const result = await fetchCustomerOrdersAction({
        vendorId,
        userId: customer.userId,
      });
      if (reqId !== requestIdRef.current) return;
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOrders(result.data);
    });
  };

  const columns: ColumnDef<VendorCustomerSummary>[] = [
    {
      accessorKey: 'name',
      header: 'Customer',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <UserRound className="size-4" />
          </div>
          <div>
            <p className="font-medium text-foreground">
              {row.original.name || 'Unnamed Buyer'}
            </p>
            <p className="text-xs text-muted-foreground">
              {row.original.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'orderCount',
      header: 'Orders',
      cell: ({ row }) => (
        <span className="font-mono text-sm font-medium">
          {row.original.orderCount}
        </span>
      ),
    },
    {
      accessorKey: 'totalSpent',
      header: 'Lifetime Spend',
      cell: ({ row }) => (
        <span className="font-mono text-sm font-semibold text-foreground">
          {formatCurrency(row.original.totalSpent)}
        </span>
      ),
    },
    {
      accessorKey: 'lastOrderAt',
      header: 'Last Order',
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(row.original.lastOrderAt)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openHistory(row.original)}
          >
            <History className="size-3.5" />
            Order History
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers CRM"
        description="Buyers who have placed orders with your store, with lifetime spend and order history."
      />

      <DataTable
        columns={columns}
        data={customers.items}
        meta={{
          total: customers.total,
          page: customers.page,
          limit: customers.limit,
          totalPages: customers.totalPages,
        }}
        enableUrlSearch
        enableUrlPagination
        searchPlaceholder="Search by customer name or email..."
        emptyTitle="No customers yet"
        emptyDescription="Once buyers place orders with your store, they will appear here."
      />

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{selected?.name || selected?.email}</SheetTitle>
            <SheetDescription>
              {selected?.email} · {selected?.orderCount ?? 0} order
              {selected?.orderCount === 1 ? '' : 's'} ·{' '}
              {formatCurrency(selected?.totalSpent ?? 0)} lifetime spend
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-3">
            {isLoadingOrders ? (
              <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
                <Loader2 className="mr-2 size-4 animate-spin" />
                Loading order history...
              </div>
            ) : orders.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No orders found for this customer.
              </p>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="space-y-2 rounded-xl border border-border bg-card p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      #{order.id.slice(0, 8)}
                    </span>
                    <StatusBadge status={order.status} />
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {formatDate(order.createdAt)}
                    </span>
                    <span className="font-mono font-semibold text-foreground">
                      {formatCurrency(order.total)}
                    </span>
                  </div>
                  {order.items && order.items.length > 0 ? (
                    <ul className="space-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
                      {order.items.map((item) => (
                        <li key={item.id} className="flex justify-between gap-2">
                          <span className="truncate">
                            {item.quantity}×{' '}
                            {item.product?.id ? (
                              <Link
                                href={`/dashboard/products/${item.product.id}/edit`}
                                className="hover:text-primary hover:underline"
                              >
                                {item.product.title}
                              </Link>
                            ) : (
                              (item.product?.title ?? 'Item')
                            )}
                          </span>
                          <span className="shrink-0 font-mono">
                            {formatCurrency(item.unitPriceAtPurchase)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="pt-1">
                    <Button variant="link" size="sm" className="h-auto p-0" asChild>
                      <Link href={`/dashboard/orders/${order.id}`}>
                        Open Order Detail
                        <ExternalLink className="ml-1 size-3" />
                      </Link>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
