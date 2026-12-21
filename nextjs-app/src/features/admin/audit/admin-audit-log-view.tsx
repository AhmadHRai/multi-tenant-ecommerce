'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, Search, X } from 'lucide-react';

import type { AdminAuditLog, PaginationMeta } from '@/features/admin/types';
import { formatDate } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { DataTable } from '@/shared/ui/data-table';
import { Input } from '@/shared/ui/input';
import { PageHeader } from '@/shared/ui/page-header';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/ui/sheet';

interface AdminAuditLogViewProps {
  readonly logs: readonly AdminAuditLog[];
  readonly meta: PaginationMeta;
  readonly initialAction: string;
  readonly initialEntityType: string;
  readonly initialVendorId?: string;
}

export function AdminAuditLogView({
  logs,
  meta,
  initialAction,
  initialEntityType,
  initialVendorId,
}: AdminAuditLogViewProps) {
  const router = useRouter();
  const [actionFilter, setActionFilter] = useState(initialAction);
  const [entityFilter, setEntityFilter] = useState(initialEntityType);
  const [selectedLog, setSelectedLog] = useState<AdminAuditLog | null>(null);

  const navigate = (
    nextPage: number,
    action: string,
    entityType: string,
    vendorId: string | undefined = initialVendorId
  ) => {
    const params = new URLSearchParams();
    if (nextPage > 1) params.set('page', String(nextPage));
    if (action.trim()) params.set('action', action.trim());
    if (entityType.trim()) params.set('entityType', entityType.trim());
    if (vendorId) params.set('vendorId', vendorId);
    const qs = params.toString();
    router.push(qs ? `/admin/audit-log?${qs}` : '/admin/audit-log');
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(1, actionFilter, entityFilter);
  };

  const columns = useMemo<ColumnDef<AdminAuditLog>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'Timestamp',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: 'actor',
        header: 'Actor',
        cell: ({ row }) => {
          const actor = row.original.actor;
          return (
            <div className="text-sm">
              {actor?.email ? (
                <Link
                  href={`/admin/users?search=${encodeURIComponent(actor.email)}`}
                  className="font-medium hover:text-primary hover:underline"
                >
                  {actor.name ?? 'User'}
                </Link>
              ) : (
                <div className="font-medium">{actor?.name ?? 'System'}</div>
              )}
              <div className="text-xs text-muted-foreground">
                {actor?.email ?? row.original.actorId}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'action',
        header: 'Action',
        cell: ({ row }) => (
          <Badge variant="secondary" className="font-mono text-xs">
            {row.original.action}
          </Badge>
        ),
      },
      {
        id: 'entity',
        header: 'Entity',
        cell: ({ row }) => (
          <div className="text-xs">
            <span className="font-medium text-foreground">
              {row.original.entityType}
            </span>
            <span className="ml-1.5 font-mono text-muted-foreground">
              {row.original.entityId.slice(0, 8)}
            </span>
          </div>
        ),
      },
      {
        id: 'diff',
        header: () => <div className="text-right">Details</div>,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedLog(row.original)}
            >
              <Eye className="mr-1 size-3.5" />
              Inspect
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Audit Log"
        description="Immutable global audit trail of platform and vendor mutations."
      />

      <form
        onSubmit={handleFilterSubmit}
        className="flex flex-wrap items-center gap-2"
      >
        <div className="relative w-56">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Filter by action..."
            className="pl-9"
          />
        </div>
        <Input
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          placeholder="Entity type (e.g. Vendor, User)"
          className="w-56"
        />
        <Button type="submit" variant="secondary">
          Filter
        </Button>
        {initialVendorId ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate(1, actionFilter, entityFilter, undefined)}
          >
            Vendor: {initialVendorId.slice(0, 8)}
            <X className="ml-1.5 size-3.5" />
          </Button>
        ) : null}
      </form>

      <DataTable
        columns={columns}
        data={logs}
        emptyTitle="No audit events"
        emptyDescription="No audit log entries match your current filter."
      />

      {meta.totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {meta.page} of {meta.totalPages} ({meta.total} entries)
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={meta.page <= 1}
              onClick={() => navigate(meta.page - 1, actionFilter, entityFilter)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={meta.page >= meta.totalPages}
              onClick={() => navigate(meta.page + 1, actionFilter, entityFilter)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <Sheet
        open={selectedLog !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null);
        }}
      >
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="font-mono text-sm">
              {selectedLog?.action}
            </SheetTitle>
            <SheetDescription>
              {selectedLog?.entityType} · {selectedLog?.entityId}
            </SheetDescription>
          </SheetHeader>
          {selectedLog ? (
            <div className="mt-6 space-y-4">
              <div className="space-y-1 text-xs text-muted-foreground">
                <div>
                  <strong className="text-foreground">Actor:</strong>{' '}
                  {selectedLog.actor?.email ?? selectedLog.actorId}
                </div>
                <div>
                  <strong className="text-foreground">Timestamp:</strong>{' '}
                  {formatDate(selectedLog.createdAt)}
                </div>
                {selectedLog.vendorId ? (
                  <div>
                    <strong className="text-foreground">Vendor ID:</strong>{' '}
                    <span className="font-mono">{selectedLog.vendorId}</span>
                  </div>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Before
                </h4>
                <pre className="max-h-60 overflow-auto rounded-md border border-border bg-muted/40 p-3 text-xs">
                  {selectedLog.before !== undefined && selectedLog.before !== null
                    ? JSON.stringify(selectedLog.before, null, 2)
                    : 'null'}
                </pre>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  After
                </h4>
                <pre className="max-h-60 overflow-auto rounded-md border border-border bg-muted/40 p-3 text-xs">
                  {selectedLog.after !== undefined && selectedLog.after !== null
                    ? JSON.stringify(selectedLog.after, null, 2)
                    : 'null'}
                </pre>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
