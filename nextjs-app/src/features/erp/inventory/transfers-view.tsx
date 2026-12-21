'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  CheckCircle2,
  Plus,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

import {
  cancelStockTransferAction,
  completeStockTransferAction,
  createStockTransferAction,
  dispatchStockTransferAction,
} from '@/features/erp/transfers.actions';
import type {
  StockTransferItem,
  VendorVariantOption,
  WarehouseItem,
} from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { EmptyState } from '@/shared/ui/empty-state';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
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
import { Textarea } from '@/shared/ui/textarea';

interface DraftTransferLine {
  readonly key: string;
  readonly variantId: string;
  readonly quantity: number;
}

export function TransfersView({
  vendorId,
  transfers,
  warehouses,
  variants,
  canWrite,
  initialCreate,
  initialVariantId,
  initialFromWarehouseId,
}: {
  readonly vendorId: string;
  readonly transfers: readonly StockTransferItem[];
  readonly warehouses: readonly WarehouseItem[];
  readonly variants: readonly VendorVariantOption[];
  readonly canWrite: boolean;
  readonly initialCreate?: boolean;
  readonly initialVariantId?: string;
  readonly initialFromWarehouseId?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const idempotencyKeysRef = useRef<Map<string, string>>(new Map());

  const getStableKey = (action: 'dispatch' | 'complete', transferId: string) => {
    const mapKey = `${action}:${transferId}`;
    const existing = idempotencyKeysRef.current.get(mapKey);
    if (existing) return existing;
    const created = crypto.randomUUID();
    idempotencyKeysRef.current.set(mapKey, created);
    return created;
  };

  const defaultFrom =
    initialFromWarehouseId || warehouses[0]?.id || '';
  const defaultTo =
    warehouses.find((w) => w.id !== defaultFrom)?.id ??
    warehouses[1]?.id ??
    warehouses[0]?.id ??
    '';

  const [createOpen, setCreateOpen] = useState(Boolean(initialCreate));
  const [fromWarehouseId, setFromWarehouseId] = useState(defaultFrom);
  const [toWarehouseId, setToWarehouseId] = useState(defaultTo);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<readonly DraftTransferLine[]>([
    {
      key: 'tr-1',
      variantId:
        variants.find((v) => v.variantId === initialVariantId)?.variantId ??
        variants[0]?.variantId ??
        '',
      quantity: 5,
    },
  ]);

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      {
        key: `tr-${Date.now()}-${prev.length}`,
        variantId: variants[0]?.variantId ?? '',
        quantity: 5,
      },
    ]);
  };

  const handleCreate = () => {
    if (!fromWarehouseId || !toWarehouseId || fromWarehouseId === toWarehouseId) {
      toast.error('Select two different warehouses.');
      return;
    }
    const valid = lines.filter((l) => l.variantId && l.quantity > 0);
    if (valid.length === 0) {
      toast.error('Add at least one SKU to transfer.');
      return;
    }

    startTransition(async () => {
      const res = await createStockTransferAction({
        vendorId,
        fromWarehouseId,
        toWarehouseId,
        notes: notes || undefined,
        items: valid.map((l) => ({
          variantId: l.variantId,
          quantity: l.quantity,
        })),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Stock transfer created');
      setCreateOpen(false);
      setNotes('');
      setLines([
        {
          key: `tr-${Date.now()}`,
          variantId: variants[0]?.variantId ?? '',
          quantity: 5,
        },
      ]);
      router.refresh();
    });
  };

  const handleDispatch = (transferId: string) => {
    const key = getStableKey('dispatch', transferId);
    startTransition(async () => {
      const res = await dispatchStockTransferAction({
        vendorId,
        transferId,
        idempotencyKey: key,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      idempotencyKeysRef.current.delete(`dispatch:${transferId}`);
      toast.success('Transfer dispatched (in transit)');
      router.refresh();
    });
  };

  const handleComplete = (transferId: string) => {
    const key = getStableKey('complete', transferId);
    startTransition(async () => {
      const res = await completeStockTransferAction({
        vendorId,
        transferId,
        idempotencyKey: key,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      idempotencyKeysRef.current.delete(`complete:${transferId}`);
      toast.success('Transfer completed and destination stock updated');
      router.refresh();
    });
  };

  const handleCancel = (transferId: string) => {
    startTransition(async () => {
      const res = await cancelStockTransferAction({ vendorId, transferId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Transfer cancelled');
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Transfers"
        description="Move inventory between your warehouses with atomic dispatch and receipt."
        actions={
          canWrite ? (
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 size-4" />
              New Transfer
            </Button>
          ) : null
        }
      />

      {transfers.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="size-6" />}
          title="No stock transfers yet"
          description="Create a transfer to rebalance stock across warehouses."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Transfer</TableHead>
                    <TableHead>Route</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transfers.map((tr) => (
                    <TableRow key={tr.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        #{tr.id.slice(0, 8)}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="font-medium">
                          {tr.fromWarehouse?.code ?? tr.fromWarehouseId}
                        </span>
                        <span className="mx-1.5 text-muted-foreground">→</span>
                        <span className="font-medium">
                          {tr.toWarehouse?.code ?? tr.toWarehouseId}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {tr.items.reduce((sum, i) => sum + i.quantity, 0)} units
                        ({tr.items.length} SKU)
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={tr.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {canWrite ? (
                          <div className="inline-flex items-center gap-1.5">
                            {tr.status === 'draft' ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() => handleDispatch(tr.id)}
                              >
                                <Send className="mr-1 size-3.5" />
                                Dispatch
                              </Button>
                            ) : null}
                            {tr.status === 'in_transit' ? (
                              <Button
                                type="button"
                                size="sm"
                                disabled={isPending}
                                onClick={() => handleComplete(tr.id)}
                              >
                                <CheckCircle2 className="mr-1 size-3.5" />
                                Complete
                              </Button>
                            ) : null}
                            {tr.status === 'draft' ? (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                disabled={isPending}
                                onClick={() => handleCancel(tr.id)}
                                aria-label="Cancel transfer"
                              >
                                <XCircle className="size-4 text-destructive" />
                              </Button>
                            ) : null}
                          </div>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>New Stock Transfer</DialogTitle>
            <DialogDescription>
              Move stock between two active warehouses.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Source Warehouse</Label>
                <Select
                  value={fromWarehouseId}
                  onValueChange={setFromWarehouseId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="From warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name} ({w.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Destination Warehouse</Label>
                <Select value={toWarehouseId} onValueChange={setToWarehouseId}>
                  <SelectTrigger>
                    <SelectValue placeholder="To warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name} ({w.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Items</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addLine}
                >
                  <Plus className="mr-1 size-3.5" />
                  Add SKU
                </Button>
              </div>
              {lines.map((line) => (
                <div
                  key={line.key}
                  className="grid grid-cols-12 items-center gap-2"
                >
                  <div className="col-span-8">
                    <Select
                      value={line.variantId}
                      onValueChange={(v) =>
                        setLines((prev) =>
                          prev.map((x) =>
                            x.key === line.key ? { ...x, variantId: v } : x
                          )
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select SKU" />
                      </SelectTrigger>
                      <SelectContent>
                        {variants.map((v) => (
                          <SelectItem key={v.variantId} value={v.variantId}>
                            {v.sku} — {v.productTitle}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="number"
                      min={1}
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((x) =>
                            x.key === line.key
                              ? {
                                  ...x,
                                  quantity: Math.max(
                                    1,
                                    Number.parseInt(e.target.value, 10) || 1
                                  ),
                                }
                              : x
                          )
                        )
                      }
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    {lines.length > 1 ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          setLines((prev) =>
                            prev.filter((x) => x.key !== line.key)
                          )
                        }
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tr-notes">Notes (optional)</Label>
              <Textarea
                id="tr-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" disabled={isPending} onClick={handleCreate}>
              {isPending ? 'Creating...' : 'Create Transfer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
