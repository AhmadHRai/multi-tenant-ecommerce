'use client';

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactElement,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { Boxes, Search } from 'lucide-react';
import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  useQueryStates,
} from 'nuqs';
import { toast } from 'sonner';

import {
  adjustStockAction,
  type StockMovementReasonValue,
} from '@/features/erp/inventory.actions';
import { AdjustStockDialog } from '@/features/erp/inventory/adjust-stock-dialog';
import { createInventoryColumns } from '@/features/erp/inventory/inventory-columns';
import type {
  InventoryLevelItem,
  PaginatedResponse,
  WarehouseItem,
} from '@/features/erp/types';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { EmptyState } from '@/shared/ui/empty-state';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

export interface InventoryLevelsViewProps {
  readonly vendorId: string;
  readonly data: PaginatedResponse<InventoryLevelItem>;
  readonly warehouses: readonly WarehouseItem[];
  readonly canWrite: boolean;
}

export function InventoryLevelsView({
  vendorId,
  data,
  warehouses,
  canWrite,
}: InventoryLevelsViewProps): ReactElement {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useQueryStates(
    {
      warehouseId: parseAsString.withDefault(''),
      lowStockOnly: parseAsBoolean.withDefault(false),
      search: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false }
  );

  // Adjust Stock modal
  const [adjustTarget, setAdjustTarget] = useState<InventoryLevelItem | null>(
    null
  );
  const adjustIdempotencyRef = useRef<{
    fingerprint: string;
    key: string;
  } | null>(null);
  const [mode, setMode] = useState<'delta' | 'cycle_count'>('delta');
  const [deltaStr, setDeltaStr] = useState('0');
  const [cycleTargetStr, setCycleTargetStr] = useState('0');
  const [reason, setReason] = useState<StockMovementReasonValue>('correction');
  const [note, setNote] = useState('');
  const [reorderPointStr, setReorderPointStr] = useState('');

  const openAdjustModal = useCallback((item: InventoryLevelItem): void => {
    setAdjustTarget(item);
    adjustIdempotencyRef.current = null;
    setMode('delta');
    setDeltaStr('0');
    setCycleTargetStr(String(item.onHand));
    setReason('correction');
    setNote('');
    setReorderPointStr(String(item.reorderPoint));
  }, []);

  const getAdjustIdempotencyKey = (fingerprint: string): string => {
    if (
      !adjustIdempotencyRef.current ||
      adjustIdempotencyRef.current.fingerprint !== fingerprint
    ) {
      adjustIdempotencyRef.current = {
        fingerprint,
        key: crypto.randomUUID(),
      };
    }
    return adjustIdempotencyRef.current.key;
  };

  const handleAdjustSubmit = (): void => {
    if (!adjustTarget) return;
    const parsedDelta = Number.parseInt(deltaStr, 10);
    const parsedCycle = Number.parseInt(cycleTargetStr, 10);
    const parsedReorder = Number.parseInt(reorderPointStr, 10);

    if (mode === 'delta' && Number.isNaN(parsedDelta)) {
      toast.error('Enter a valid integer delta.');
      return;
    }
    if (
      mode === 'cycle_count' &&
      (Number.isNaN(parsedCycle) || parsedCycle < 0)
    ) {
      toast.error('Enter a valid non-negative cycle count.');
      return;
    }

    const fingerprint = [
      adjustTarget.variantId,
      adjustTarget.warehouseId,
      mode,
      mode === 'delta' ? parsedDelta : '',
      mode === 'cycle_count' ? parsedCycle : '',
      mode === 'cycle_count' ? 'cycle_count' : reason,
      note.trim(),
      Number.isNaN(parsedReorder) ? '' : parsedReorder,
    ].join('::');
    const idempotencyKey = getAdjustIdempotencyKey(fingerprint);

    startTransition(async () => {
      const res = await adjustStockAction({
        vendorId,
        variantId: adjustTarget.variantId,
        warehouseId: adjustTarget.warehouseId,
        delta: mode === 'delta' ? parsedDelta : undefined,
        cycleCountTarget: mode === 'cycle_count' ? parsedCycle : undefined,
        reason: mode === 'cycle_count' ? 'cycle_count' : reason,
        note: note || undefined,
        reorderPoint: Number.isNaN(parsedReorder) ? undefined : parsedReorder,
        idempotencyKey,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(`Updated stock for ${adjustTarget.variant.sku}`);
      adjustIdempotencyRef.current = null;
      setAdjustTarget(null);
      router.refresh();
    });
  };

  const columns = useMemo(
    () =>
      createInventoryColumns({
        canWrite,
        onAdjust: openAdjustModal,
      }),
    [canWrite, openAdjustModal]
  );

  const table = useReactTable({
    data: [...data.items],
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Stock Levels"
        description="Per-warehouse on-hand, reserved, available, incoming stock, and valuation."
      />

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => void setQuery({ lowStockOnly: false, page: 1 })}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                !query.lowStockOnly
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              All SKUs
            </button>
            <button
              type="button"
              onClick={() => void setQuery({ lowStockOnly: true, page: 1 })}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                query.lowStockOnly
                  ? 'bg-background text-destructive shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Low Stock
            </button>
          </div>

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
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query.search}
            onChange={(e) => void setQuery({ search: e.target.value, page: 1 })}
            placeholder="Search SKU or product..."
            className="pl-8"
          />
        </div>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={<Boxes className="size-6" />}
          title="No inventory records found"
          description="Try clearing filters or add products with tracked inventory."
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
                  Page {data.page} of {data.totalPages} ({data.total} rows)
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

      <AdjustStockDialog
        target={adjustTarget}
        onClose={() => setAdjustTarget(null)}
        mode={mode}
        onModeChange={setMode}
        deltaStr={deltaStr}
        onDeltaStrChange={setDeltaStr}
        cycleTargetStr={cycleTargetStr}
        onCycleTargetStrChange={setCycleTargetStr}
        reason={reason}
        onReasonChange={setReason}
        reorderPointStr={reorderPointStr}
        onReorderPointStrChange={setReorderPointStr}
        note={note}
        onNoteChange={setNote}
        isPending={isPending}
        onSubmit={handleAdjustSubmit}
      />
    </div>
  );
}
