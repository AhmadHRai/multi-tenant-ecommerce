'use client';

import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import {
  ArrowLeftRight,
  ClipboardList,
  History,
  Sliders,
} from 'lucide-react';

import type { InventoryLevelItem } from '@/features/erp/types';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(val);
}

export interface InventoryColumnsOptions {
  readonly canWrite: boolean;
  readonly onAdjust: (item: InventoryLevelItem) => void;
}

export function createInventoryColumns({
  canWrite,
  onAdjust,
}: InventoryColumnsOptions): ColumnDef<InventoryLevelItem>[] {
  return [
    {
      id: 'sku',
      header: 'SKU / Product',
      cell: ({ row }) => (
        <div>
          <Link
            href={`/dashboard/products/${row.original.variant.product.id}/edit`}
            className="font-mono text-xs font-semibold text-primary hover:underline"
          >
            {row.original.variant.sku}
          </Link>
          <div className="text-xs text-muted-foreground">
            {row.original.variant.product.title}
          </div>
        </div>
      ),
    },
    {
      id: 'warehouse',
      header: 'Warehouse',
      cell: ({ row }) => (
        <Link
          href="/dashboard/inventory/warehouses"
          className="text-xs font-medium hover:text-primary hover:underline"
        >
          {row.original.warehouse.name}{' '}
          <span className="font-mono text-muted-foreground">
            ({row.original.warehouse.code})
          </span>
        </Link>
      ),
    },
    {
      accessorKey: 'onHand',
      header: 'On Hand',
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.onHand}</span>
      ),
    },
    {
      accessorKey: 'reserved',
      header: 'Reserved',
      cell: ({ row }) => (
        <span className="text-muted-foreground tabular-nums">
          {row.original.reserved}
        </span>
      ),
    },
    {
      id: 'available',
      header: 'Available',
      cell: ({ row }) => {
        const avail =
          row.original.available ?? row.original.onHand - row.original.reserved;
        const low = avail <= row.original.reorderPoint;
        return (
          <span
            className={cn(
              'font-semibold tabular-nums',
              low ? 'text-destructive' : 'text-foreground'
            )}
          >
            {avail}
          </span>
        );
      },
    },
    {
      accessorKey: 'incoming',
      header: 'Incoming',
      cell: ({ row }) => (
        <span className="text-muted-foreground tabular-nums">
          {row.original.incoming}
        </span>
      ),
    },
    {
      accessorKey: 'reorderPoint',
      header: 'Reorder Pt',
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.reorderPoint}</span>
      ),
    },
    {
      id: 'valuation',
      header: 'Valuation',
      cell: ({ row }) => {
        const val =
          row.original.valuation ??
          row.original.onHand * Number(row.original.variant.costPrice ?? 0);
        return <span className="tabular-nums">{formatCurrency(val)}</span>;
      },
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const item = row.original;
        const reorderQty = item.reorderQty > 0 ? item.reorderQty : 20;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              asChild
              title="View stock movements ledger"
            >
              <Link
                href={`/dashboard/inventory/movements?variantId=${encodeURIComponent(item.variantId)}&warehouseId=${encodeURIComponent(item.warehouseId)}`}
              >
                <History className="size-3.5" />
              </Link>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              asChild
              title="Transfer stock from this warehouse"
            >
              <Link
                href={`/dashboard/inventory/transfers?create=1&variantId=${encodeURIComponent(item.variantId)}&fromWarehouseId=${encodeURIComponent(item.warehouseId)}`}
              >
                <ArrowLeftRight className="size-3.5" />
              </Link>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              asChild
              title="Create Purchase Order for this SKU"
            >
              <Link
                href={`/dashboard/inventory/purchase-orders?create=1&variantId=${encodeURIComponent(item.variantId)}&warehouseId=${encodeURIComponent(item.warehouseId)}&qty=${reorderQty}`}
              >
                <ClipboardList className="size-3.5" />
              </Link>
            </Button>
            {canWrite ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onAdjust(item)}
              >
                <Sliders className="mr-1.5 size-3.5" />
                Adjust
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];
}
