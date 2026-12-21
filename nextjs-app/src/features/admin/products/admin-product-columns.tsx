'use client';

import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Ban,
  ExternalLink,
  Eye,
  Package,
  RotateCcw,
  Trash2,
} from 'lucide-react';

import type { AdminProduct } from '@/features/admin/types';
import {
  formatCurrency,
  formatDate,
  toDecimalNumber,
} from '@/shared/lib/format';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Button } from '@/shared/ui/button';
import { StatusBadge } from '@/shared/ui/status-badge';

function getPriceRangeLabel(product: AdminProduct): string {
  const prices = product.variants.map((v) => toDecimalNumber(v.price));
  if (prices.length === 0) {
    return formatCurrency(toDecimalNumber(product.basePrice ?? 0));
  }
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max
    ? formatCurrency(min)
    : `${formatCurrency(min)} – ${formatCurrency(max)}`;
}

export interface AdminProductColumnsOptions {
  readonly canModerate: boolean;
  readonly canDelete: boolean;
  readonly isPending: boolean;
  readonly onInspect: (product: AdminProduct) => void;
  readonly onSuspend: (product: AdminProduct) => void;
  readonly onRestore: (product: AdminProduct) => void;
  readonly onDelete: (product: AdminProduct) => void;
}

export function createAdminProductColumns({
  canModerate,
  canDelete,
  isPending,
  onInspect,
  onSuspend,
  onRestore,
  onDelete,
}: AdminProductColumnsOptions): ColumnDef<AdminProduct>[] {
  return [
    {
      id: 'product',
      header: 'Product',
      cell: ({ row }) => {
        const p = row.original;
        const thumb = resolveMediaUrl(p.images[0]?.url);
        return (
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
              {thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumb}
                  alt={p.title}
                  className="size-full object-cover"
                />
              ) : (
                <Package className="size-4 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onInspect(p)}
                className="block max-w-xs truncate text-left font-medium text-foreground hover:text-primary hover:underline"
              >
                {p.title}
              </button>
              <div className="truncate text-xs text-muted-foreground">
                {p.category.name} · {p.variants.length} variant
                {p.variants.length === 1 ? '' : 's'}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      id: 'vendor',
      header: 'Store',
      cell: ({ row }) => {
        const v = row.original.vendor;
        return (
          <div className="space-y-1">
            <Link
              href={`/admin/vendors?q=${encodeURIComponent(v.name)}`}
              className="block text-sm font-medium text-foreground hover:text-primary hover:underline"
            >
              {v.name}
            </Link>
            {v.status !== 'active' ? (
              <StatusBadge status={v.status} className="text-[11px]" />
            ) : null}
          </div>
        );
      },
    },
    {
      id: 'price',
      header: 'Price',
      cell: ({ row }) => (
        <span className="font-mono text-sm tabular-nums">
          {getPriceRangeLabel(row.original)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const p = row.original;
        return (
          <div className="space-y-1">
            <StatusBadge status={p.status} />
            {p.status === 'suspended' && p.moderationReason ? (
              <p
                className="max-w-48 truncate text-xs text-destructive"
                title={p.moderationReason}
              >
                {p.moderationReason}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const p = row.original;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onInspect(p)}
              aria-label={`Inspect ${p.title}`}
            >
              <Eye className="size-3.5" />
            </Button>

            {p.status === 'published' && p.vendor.status === 'active' ? (
              <Button variant="ghost" size="sm" asChild>
                <Link
                  href={`/product/${p.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="View on storefront"
                  aria-label={`View ${p.title} on storefront`}
                >
                  <ExternalLink className="size-3.5" />
                </Link>
              </Button>
            ) : null}

            {canModerate &&
            p.status !== 'suspended' &&
            p.vendor.status !== 'deleted' ? (
              <Button
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => onSuspend(p)}
              >
                <Ban className="mr-1 size-3.5 text-destructive" />
                Suspend
              </Button>
            ) : null}

            {canModerate &&
            p.status === 'suspended' &&
            p.vendor.status !== 'deleted' ? (
              <Button
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => onRestore(p)}
              >
                <RotateCcw className="mr-1 size-3.5" />
                Restore
              </Button>
            ) : null}

            {canDelete && p.status !== 'published' ? (
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={isPending}
                onClick={() => onDelete(p)}
                aria-label={`Delete ${p.title}`}
              >
                <Trash2 className="size-3.5" />
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];
}
