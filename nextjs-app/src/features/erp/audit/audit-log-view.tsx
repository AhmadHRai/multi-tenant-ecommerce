'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { FileDiff, X } from 'lucide-react';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';

import type { PaginatedResponse } from '@/features/erp/types';
import type { AuditLogEntry } from '@/features/erp/audit/types';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { DataTable } from '@/shared/ui/data-table';
import { Input } from '@/shared/ui/input';
import { PageHeader } from '@/shared/ui/page-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/ui/sheet';
import { formatDate } from '@/shared/lib/format';

interface AuditLogViewProps {
  readonly logs: PaginatedResponse<AuditLogEntry>;
}

function prettyJson(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

const ENTITY_TYPES = [
  'Order',
  'Product',
  'InventoryLevel',
  'PurchaseOrder',
  'StockTransfer',
  'Warehouse',
  'Supplier',
  'Coupon',
  'VendorMember',
  'Vendor',
] as const;

function getAuditEntityHref(entityType: string, entityId: string): string | null {
  switch (entityType) {
    case 'Order':
      return `/dashboard/orders/${entityId}`;
    case 'Product':
      return `/dashboard/products/${entityId}/edit`;
    case 'InventoryLevel':
      return '/dashboard/inventory';
    case 'PurchaseOrder':
      return '/dashboard/inventory/purchase-orders';
    case 'StockTransfer':
      return '/dashboard/inventory/transfers';
    case 'Warehouse':
      return '/dashboard/inventory/warehouses';
    case 'Supplier':
      return '/dashboard/inventory/suppliers';
    case 'Coupon':
      return '/dashboard/coupons';
    case 'VendorMember':
      return '/dashboard/team';
    case 'Vendor':
      return '/dashboard/settings';
    default:
      return null;
  }
}

export function AuditLogView({ logs }: AuditLogViewProps) {
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);
  const [query, setQuery] = useQueryStates(
    {
      action: parseAsString.withDefault(''),
      entityType: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false }
  );

  const columns: ColumnDef<AuditLogEntry>[] = [
    {
      accessorKey: 'createdAt',
      header: 'Timestamp',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground">
          {formatDate(row.original.createdAt, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Action',
      cell: ({ row }) => (
        <Badge variant="outline" className="font-mono text-xs">
          {row.original.action}
        </Badge>
      ),
    },
    {
      id: 'entity',
      header: 'Entity',
      cell: ({ row }) => {
        const href = getAuditEntityHref(
          row.original.entityType,
          row.original.entityId
        );
        return (
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              {row.original.entityType}
            </p>
            {href ? (
              <Link
                href={href}
                className="font-mono text-xs text-primary hover:underline"
              >
                {row.original.entityId.slice(0, 12)}
              </Link>
            ) : (
              <p className="font-mono text-xs text-muted-foreground">
                {row.original.entityId.slice(0, 12)}
              </p>
            )}
          </div>
        );
      },
    },
    {
      id: 'actor',
      header: 'Actor',
      cell: ({ row }) => (
        <span className="text-sm text-foreground">
          {row.original.actor?.name ||
            row.original.actor?.email ||
            row.original.actorId?.slice(0, 8) ||
            'System'}
        </span>
      ),
    },
    {
      id: 'diff',
      header: '',
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelected(row.original)}
          >
            <FileDiff className="size-3.5" />
            JSON Diff
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description="Immutable transaction-backed trail of all store mutations with before/after JSON snapshots."
      />

      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={query.entityType || 'all'}
          onValueChange={(v) =>
            void setQuery({ entityType: v === 'all' ? '' : v, page: 1 })
          }
        >
          <SelectTrigger className="h-9 w-48">
            <SelectValue placeholder="All Entities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Entities</SelectItem>
            {ENTITY_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          value={query.action}
          onChange={(e) =>
            void setQuery({ action: e.target.value || null, page: 1 })
          }
          placeholder="Filter by action (e.g. order.ship)..."
          className="h-9 w-64"
        />

        {query.action || query.entityType ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              void setQuery({ action: null, entityType: null, page: 1 })
            }
          >
            Clear filters
            <X className="ml-1 size-3.5" />
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={logs.items}
        meta={{
          total: logs.total,
          page: logs.page,
          limit: logs.limit,
          totalPages: logs.totalPages,
        }}
        enableUrlPagination
        emptyTitle="No audit events yet"
        emptyDescription="Mutations across orders, inventory, catalog, and team will be recorded here."
      />

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle className="font-mono text-base">
              {selected?.action}
            </SheetTitle>
            <SheetDescription>
              {selected?.entityType} · {selected?.entityId} ·{' '}
              {formatDate(selected?.createdAt)}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Before
              </p>
              <pre className="max-h-[60vh] overflow-auto rounded-xl border border-border bg-muted/40 p-3 font-mono text-xs text-foreground">
                {prettyJson(selected?.before)}
              </pre>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                After
              </p>
              <pre className="max-h-[60vh] overflow-auto rounded-xl border border-border bg-muted/40 p-3 font-mono text-xs text-foreground">
                {prettyJson(selected?.after)}
              </pre>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
