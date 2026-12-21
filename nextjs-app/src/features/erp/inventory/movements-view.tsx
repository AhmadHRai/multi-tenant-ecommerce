'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { History, X } from 'lucide-react';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';

import type {
  PaginatedResponse,
  StockMovementItem,
  WarehouseItem,
} from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageHeader } from '@/shared/ui/page-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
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

const MOVEMENT_REASONS: readonly string[] = [
  'purchase_reserve',
  'order_ship',
  'order_cancel_release',
  'return_restock',
  'po_receive',
  'transfer_out',
  'transfer_in',
  'cycle_count',
  'damaged',
  'lost',
  'found',
  'correction',
];

function getReferenceHref(
  referenceType?: string | null,
  referenceId?: string | null
): string | null {
  if (!referenceType) return null;
  if (referenceType === 'order' && referenceId) {
    return `/dashboard/orders/${referenceId}`;
  }
  if (referenceType === 'purchase_order') {
    return '/dashboard/inventory/purchase-orders';
  }
  if (referenceType === 'transfer') {
    return '/dashboard/inventory/transfers';
  }
  return null;
}

export function MovementsView({
  data,
  warehouses,
}: {
  readonly data: PaginatedResponse<StockMovementItem>;
  readonly warehouses: readonly WarehouseItem[];
}) {
  const [query, setQuery] = useQueryStates(
    {
      warehouseId: parseAsString.withDefault(''),
      variantId: parseAsString.withDefault(''),
      reason: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false }
  );

  const columns = useMemo<ColumnDef<StockMovementItem>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'Timestamp',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {new Date(row.original.createdAt).toLocaleString()}
          </span>
        ),
      },
      {
        id: 'sku',
        header: 'SKU / Product',
        cell: ({ row }) => {
          const sku = row.original.variant?.sku;
          const product = row.original.variant?.product;
          return (
            <div>
              {sku ? (
                <Link
                  href={`/dashboard/inventory?search=${encodeURIComponent(sku)}`}
                  className="font-mono text-xs font-semibold text-primary hover:underline"
                >
                  {sku}
                </Link>
              ) : (
                <div className="font-mono text-xs font-semibold">
                  {row.original.variantId}
                </div>
              )}
              {product ? (
                <Link
                  href={`/dashboard/products/${product.id}/edit`}
                  className="block text-xs text-muted-foreground hover:text-foreground hover:underline"
                >
                  {product.title}
                </Link>
              ) : (
                <div className="text-xs text-muted-foreground">—</div>
              )}
            </div>
          );
        },
      },
      {
        id: 'warehouse',
        header: 'Warehouse',
        cell: ({ row }) => (
          <Link
            href={`/dashboard/inventory?warehouseId=${encodeURIComponent(row.original.warehouseId)}`}
            className="text-xs hover:text-primary hover:underline"
          >
            {row.original.warehouse?.code ?? row.original.warehouseId}
          </Link>
        ),
      },
      {
        accessorKey: 'reason',
        header: 'Reason',
        cell: ({ row }) => <StatusBadge status={row.original.reason} />,
      },
      {
        accessorKey: 'changeOnHand',
        header: 'On-Hand Δ',
        cell: ({ row }) => {
          const v = row.original.changeOnHand;
          return (
            <span
              className={cn(
                'font-mono text-xs font-semibold tabular-nums',
                v > 0
                  ? 'text-primary'
                  : v < 0
                    ? 'text-destructive'
                    : 'text-muted-foreground'
              )}
            >
              {v > 0 ? `+${v}` : v}
            </span>
          );
        },
      },
      {
        accessorKey: 'changeReserved',
        header: 'Reserved Δ',
        cell: ({ row }) => {
          const v = row.original.changeReserved;
          return (
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {v > 0 ? `+${v}` : v}
            </span>
          );
        },
      },
      {
        accessorKey: 'balanceAfter',
        header: 'Balance',
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {row.original.balanceAfter}
          </span>
        ),
      },
      {
        accessorKey: 'note',
        header: 'Note / Ref',
        cell: ({ row }) => {
          const href = getReferenceHref(
            row.original.referenceType,
            row.original.referenceId
          );
          const refLabel = row.original.referenceType
            ? `${row.original.referenceType}${row.original.referenceId ? ` #${row.original.referenceId.slice(0, 8)}` : ''}`
            : null;
          return (
            <div className="space-y-0.5 text-xs">
              {row.original.note ? (
                <p className="text-foreground">{row.original.note}</p>
              ) : null}
              {refLabel ? (
                href ? (
                  <Link
                    href={href}
                    className="font-mono text-primary hover:underline"
                  >
                    {refLabel}
                  </Link>
                ) : (
                  <span className="font-mono text-muted-foreground">
                    {refLabel}
                  </span>
                )
              ) : !row.original.note ? (
                <span className="text-muted-foreground">—</span>
              ) : null}
            </div>
          );
        },
      },
    ],
    []
  );

  const table = useReactTable({
    data: [...data.items],
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Movements Ledger"
        description="Immutable audit trail of every inventory reservation, shipment, receipt, transfer, and adjustment."
      />

      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={query.warehouseId || 'all'}
          onValueChange={(v) =>
            void setQuery({ warehouseId: v === 'all' ? '' : v, page: 1 })
          }
        >
          <SelectTrigger className="h-9 w-48">
            <SelectValue placeholder="All Warehouses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Warehouses</SelectItem>
            {warehouses.map((w) => (
              <SelectItem key={w.id} value={w.id}>
                {w.name} ({w.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={query.reason || 'all'}
          onValueChange={(v) =>
            void setQuery({ reason: v === 'all' ? '' : v, page: 1 })
          }
        >
          <SelectTrigger className="h-9 w-52">
            <SelectValue placeholder="All Reasons" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Reasons</SelectItem>
            {MOVEMENT_REASONS.map((r) => (
              <SelectItem key={r} value={r}>
                {r.replace(/_/g, ' ')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {query.variantId ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void setQuery({ variantId: '', page: 1 })}
          >
            Variant: {query.variantId.slice(0, 8)}
            <X className="ml-1.5 size-3.5" />
          </Button>
        ) : null}
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={<History className="size-6" />}
          title="No stock movements recorded"
          description="Stock changes will appear here automatically."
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

            {data.totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {data.page} of {data.totalPages} ({data.total} entries)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={data.page <= 1}
                    onClick={() => void setQuery({ page: data.page - 1 })}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={data.page >= data.totalPages}
                    onClick={() => void setQuery({ page: data.page + 1 })}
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
