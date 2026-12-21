'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import {
  Kanban,
  Search,
  ShoppingCart,
  Table as TableIcon,
} from 'lucide-react';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { toast } from 'sonner';

import {
  updateOrderStatusAction,
  type OrderStatusValue,
} from '@/features/erp/orders.actions';
import type { VendorOrder } from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { EmptyState } from '@/shared/ui/empty-state';
import { Input } from '@/shared/ui/input';
import { PageHeader } from '@/shared/ui/page-header';
import { StatusBadge } from '@/shared/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { cn } from '@/shared/lib/utils';

const ORDER_TABS: readonly { readonly value: string; readonly label: string }[] =
  [
    { value: 'all', label: 'All' },
    { value: 'pending', label: 'Pending' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'processing', label: 'Processing' },
    { value: 'packed', label: 'Packed' },
    { value: 'shipped', label: 'Shipped' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'return_requested', label: 'Returns' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

const KANBAN_COLUMNS: readonly {
  readonly status: OrderStatusValue;
  readonly label: string;
}[] = [
  { status: 'confirmed', label: 'Confirmed' },
  { status: 'processing', label: 'Processing' },
  { status: 'packed', label: 'Packed' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'delivered', label: 'Delivered' },
];

const PAGE_SIZE = 15;

function formatCurrency(val: number | string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number(val ?? 0));
}

function KanbanOrderCard({
  order,
  disabled,
}: {
  readonly order: VendorOrder;
  readonly disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: order.id,
      disabled,
    });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        'cursor-grab rounded-lg border border-border bg-card p-3 shadow-xs transition-shadow hover:shadow-sm active:cursor-grabbing',
        isDragging && 'z-20 opacity-80 ring-2 ring-primary'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/dashboard/orders/${order.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          #{order.id.slice(0, 8)}
        </Link>
        <span className="text-xs font-semibold tabular-nums text-foreground">
          {formatCurrency(order.total)}
        </span>
      </div>
      <p className="mt-1.5 truncate text-xs font-medium text-foreground">
        {order.buyer?.name || order.buyer?.email || 'Customer'}
      </p>
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{order.items?.length ?? 0} item(s)</span>
        <span>{new Date(order.createdAt).toLocaleDateString()}</span>
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  label,
  orders,
  disabled,
}: {
  readonly status: OrderStatusValue;
  readonly label: string;
  readonly orders: readonly VendorOrder[];
  readonly disabled: boolean;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-[420px] flex-col rounded-xl border border-border bg-muted/30 p-3 transition-colors',
        isOver && 'border-primary bg-primary/5'
      )}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide text-foreground uppercase">
          {label}
        </span>
        <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
          {orders.length}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2.5">
        {orders.map((order) => (
          <KanbanOrderCard key={order.id} order={order} disabled={disabled} />
        ))}
        {orders.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border/70 p-4 text-center text-xs text-muted-foreground">
            Drop order here
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function OrdersView({
  vendorId,
  initialOrders,
  canFulfill,
}: {
  readonly vendorId: string;
  readonly initialOrders: readonly VendorOrder[];
  readonly canFulfill: boolean;
}) {
  const router = useRouter();
  const [optimisticStatuses, setOptimisticStatuses] = useState<
    Record<string, string>
  >({});
  const [isPending, startTransition] = useTransition();

  const orders = useMemo(
    () =>
      initialOrders.map((order) => {
        const override = optimisticStatuses[order.id];
        return override ? { ...order, status: override } : order;
      }),
    [initialOrders, optimisticStatuses]
  );

  const [query, setQuery] = useQueryStates({
    view: parseAsString.withDefault('table'),
    status: parseAsString.withDefault('all'),
    q: parseAsString.withDefault(''),
    page: parseAsInteger.withDefault(1),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const filteredOrders = useMemo(() => {
    const term = query.q.trim().toLowerCase();
    return orders.filter((order) => {
      if (query.status !== 'all' && order.status !== query.status) {
        return false;
      }
      if (!term) return true;
      const haystack = [
        order.id,
        order.buyer?.name ?? '',
        order.buyer?.email ?? '',
        order.status,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [orders, query.status, query.q]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, query.page), totalPages);
  const pageOrders = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, safePage]);

  const columns = useMemo<ColumnDef<VendorOrder>[]>(
    () => [
      {
        accessorKey: 'id',
        header: 'Order',
        cell: ({ row }) => (
          <Link
            href={`/dashboard/orders/${row.original.id}`}
            className="font-mono text-xs font-semibold text-primary hover:underline"
          >
            #{row.original.id.slice(0, 8)}
          </Link>
        ),
      },
      {
        id: 'buyer',
        header: 'Customer',
        cell: ({ row }) => {
          const buyer = row.original.buyer;
          return (
            <div>
              {buyer?.email ? (
                <Link
                  href={`/dashboard/customers?q=${encodeURIComponent(buyer.email)}`}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {buyer.name || 'Customer'}
                </Link>
              ) : (
                <div className="font-medium text-foreground">
                  {buyer?.name || 'Customer'}
                </div>
              )}
              <div className="text-xs text-muted-foreground">
                {buyer?.email ?? '—'}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'items',
        header: 'Items',
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.items?.length ?? 0}</span>
        ),
      },
      {
        accessorKey: 'total',
        header: 'Total',
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {formatCurrency(row.original.total)}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Date',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {new Date(row.original.createdAt).toLocaleDateString()}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="text-right">
            <Button size="sm" variant="outline" asChild>
              <Link href={`/dashboard/orders/${row.original.id}`}>Manage</Link>
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: [...pageOrders],
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const handleDragEnd = (event: DragEndEvent) => {
    if (!canFulfill) {
      toast.error('You do not have permission to update order fulfillment.');
      return;
    }
    const { active, over } = event;
    if (!over) return;

    const orderId = String(active.id);
    const nextStatus = String(over.id) as OrderStatusValue;
    const current = orders.find((o) => o.id === orderId);
    if (!current || current.status === nextStatus) return;

    setOptimisticStatuses((prev) => ({ ...prev, [orderId]: nextStatus }));

    startTransition(async () => {
      const res = await updateOrderStatusAction({
        vendorId,
        orderId,
        status: nextStatus,
      });
      if (!res.ok) {
        setOptimisticStatuses((prev) => {
          const next = { ...prev };
          delete next[orderId];
          return next;
        });
        toast.error(res.error);
        return;
      }
      toast.success(`Order #${orderId.slice(0, 8)} moved to ${nextStatus}`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders & Fulfillment"
        description="Track customer orders, transition fulfillment stages, and dispatch shipments."
        actions={
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => void setQuery({ view: 'table' })}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                query.view !== 'kanban'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <TableIcon className="size-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => void setQuery({ view: 'kanban' })}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                query.view === 'kanban'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Kanban className="size-3.5" />
              Kanban
            </button>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {ORDER_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => void setQuery({ status: tab.value, page: 1 })}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                query.status === tab.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query.q}
            onChange={(e) => void setQuery({ q: e.target.value, page: 1 })}
            placeholder="Search order ID or customer..."
            className="pl-8"
          />
        </div>
      </div>

      {/* View Switcher */}
      {query.view === 'kanban' ? (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {KANBAN_COLUMNS.map((col) => (
              <KanbanColumn
                key={col.status}
                status={col.status}
                label={col.label}
                orders={filteredOrders.filter((o) => o.status === col.status)}
                disabled={!canFulfill || isPending}
              />
            ))}
          </div>
        </DndContext>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="size-6" />}
          title="No orders match your filters"
          description="Orders placed for your store will appear here."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  {table.getHeaderGroups().map((hg) => (
                    <TableRow key={hg.id}>
                      {hg.headers.map((header) => (
                        <TableHead key={header.id}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {safePage} of {totalPages} ({filteredOrders.length}{' '}
                  orders)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => void setQuery({ page: safePage - 1 })}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => void setQuery({ page: safePage + 1 })}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
