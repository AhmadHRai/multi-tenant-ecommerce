'use client';

import { useRef, useState, useTransition, type ReactElement } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardList, Plus } from 'lucide-react';
import { toast } from 'sonner';

import {
  cancelPurchaseOrderAction,
  createPurchaseOrderAction,
  markPurchaseOrderOrderedAction,
  receivePurchaseOrderAction,
} from '@/features/erp/purchasing.actions';
import { PurchaseOrdersTable } from '@/features/erp/purchasing/po-columns';
import {
  PoFormDialog,
  type DraftPoLine,
} from '@/features/erp/purchasing/po-form-dialog';
import { PoReceiveDialog } from '@/features/erp/purchasing/po-receive-dialog';
import type {
  PurchaseOrderItem,
  SupplierItem,
  VendorVariantOption,
  WarehouseItem,
} from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageHeader } from '@/shared/ui/page-header';

export interface PurchaseOrdersViewProps {
  readonly vendorId: string;
  readonly purchaseOrders: readonly PurchaseOrderItem[];
  readonly suppliers: readonly SupplierItem[];
  readonly warehouses: readonly WarehouseItem[];
  readonly variants: readonly VendorVariantOption[];
  readonly canWrite: boolean;
  readonly initialCreate?: boolean;
  readonly initialSupplierId?: string;
  readonly initialVariantId?: string;
  readonly initialWarehouseId?: string;
  readonly initialQty?: number;
}

export function PurchaseOrdersView({
  vendorId,
  purchaseOrders,
  suppliers,
  warehouses,
  variants,
  canWrite,
  initialCreate,
  initialSupplierId,
  initialVariantId,
  initialWarehouseId,
  initialQty,
}: PurchaseOrdersViewProps): ReactElement {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Create PO dialog
  const [createOpen, setCreateOpen] = useState(Boolean(initialCreate));
  const [supplierId, setSupplierId] = useState(
    suppliers.find((s) => s.id === initialSupplierId)?.id ??
      suppliers[0]?.id ??
      ''
  );
  const [warehouseId, setWarehouseId] = useState(
    initialWarehouseId ||
      warehouses.find((w) => w.isDefault)?.id ||
      warehouses[0]?.id ||
      ''
  );
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<readonly DraftPoLine[]>(() => {
    const preselected =
      variants.find((v) => v.variantId === initialVariantId) ?? variants[0];
    return [
      {
        key: 'line-1',
        variantId: preselected?.variantId ?? '',
        quantityOrdered: initialQty && initialQty > 0 ? initialQty : 10,
        unitCost: preselected?.costPrice ?? 0,
      },
    ];
  });

  // Receive Goods dialog
  const [receivePo, setReceivePo] = useState<PurchaseOrderItem | null>(null);
  const receiveIdempotencyRef = useRef<{
    fingerprint: string;
    key: string;
  } | null>(null);
  const [receiveQtys, setReceiveQtys] = useState<Record<string, number>>({});
  const [receiveNote, setReceiveNote] = useState('');

  const getReceiveIdempotencyKey = (fingerprint: string): string => {
    if (
      !receiveIdempotencyRef.current ||
      receiveIdempotencyRef.current.fingerprint !== fingerprint
    ) {
      receiveIdempotencyRef.current = {
        fingerprint,
        key: crypto.randomUUID(),
      };
    }
    return receiveIdempotencyRef.current.key;
  };

  const addLine = (): void => {
    const first = variants[0];
    setLines((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${prev.length}`,
        variantId: first?.variantId ?? '',
        quantityOrdered: 10,
        unitCost: first?.costPrice ?? 0,
      },
    ]);
  };

  const updateLine = (
    key: string,
    patch: Partial<Omit<DraftPoLine, 'key'>>
  ): void => {
    setLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, ...patch } : line))
    );
  };

  const removeLine = (key: string): void => {
    setLines((prev) => prev.filter((line) => line.key !== key));
  };

  const handleCreatePo = (): void => {
    const validLines = lines.filter(
      (l) => l.variantId && l.quantityOrdered > 0 && l.unitCost >= 0
    );
    if (!supplierId || !warehouseId || validLines.length === 0) {
      toast.error('Select supplier, warehouse, and at least one valid item.');
      return;
    }

    startTransition(async () => {
      const res = await createPurchaseOrderAction({
        vendorId,
        supplierId,
        warehouseId,
        notes: notes || undefined,
        items: validLines.map((l) => ({
          variantId: l.variantId,
          quantityOrdered: l.quantityOrdered,
          unitCost: l.unitCost,
        })),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Purchase order created');
      setCreateOpen(false);
      setNotes('');
      setLines([
        {
          key: `line-${Date.now()}`,
          variantId: variants[0]?.variantId ?? '',
          quantityOrdered: 10,
          unitCost: variants[0]?.costPrice ?? 0,
        },
      ]);
      router.refresh();
    });
  };

  const handleMarkOrdered = (poId: string): void => {
    startTransition(async () => {
      const res = await markPurchaseOrderOrderedAction({ vendorId, poId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Purchase order marked as ordered');
      router.refresh();
    });
  };

  const handleCancelPo = (poId: string): void => {
    startTransition(async () => {
      const res = await cancelPurchaseOrderAction({ vendorId, poId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Purchase order cancelled');
      router.refresh();
    });
  };

  const openReceiveModal = (po: PurchaseOrderItem): void => {
    setReceivePo(po);
    receiveIdempotencyRef.current = null;
    setReceiveNote('');
    const initial: Record<string, number> = {};
    for (const item of po.items) {
      const remaining = Math.max(0, item.quantityOrdered - item.quantityReceived);
      initial[item.id] = remaining;
    }
    setReceiveQtys(initial);
  };

  const handleReceiveSubmit = (): void => {
    if (!receivePo) return;
    const payloadItems = receivePo.items
      .map((item) => ({
        purchaseOrderItemId: item.id,
        quantityReceived: receiveQtys[item.id] ?? 0,
      }))
      .filter((entry) => entry.quantityReceived > 0);

    if (payloadItems.length === 0) {
      toast.error('Enter a quantity greater than 0 for at least one line.');
      return;
    }

    const fingerprint = [
      receivePo.id,
      receiveNote.trim(),
      payloadItems
        .map((entry) => `${entry.purchaseOrderItemId}:${entry.quantityReceived}`)
        .join('|'),
    ].join('::');
    const idempotencyKey = getReceiveIdempotencyKey(fingerprint);

    startTransition(async () => {
      const res = await receivePurchaseOrderAction({
        vendorId,
        poId: receivePo.id,
        items: payloadItems,
        note: receiveNote || undefined,
        idempotencyKey,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Goods received and inventory updated');
      receiveIdempotencyRef.current = null;
      setReceivePo(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Orders"
        description="Create supplier purchase orders, track incoming stock, and receive goods with weighted-average COGS."
        actions={
          canWrite ? (
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 size-4" />
              Create PO
            </Button>
          ) : null
        }
      />

      {purchaseOrders.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-6" />}
          title="No purchase orders yet"
          description="Create a purchase order to replenish warehouse stock."
        />
      ) : (
        <PurchaseOrdersTable
          purchaseOrders={purchaseOrders}
          canWrite={canWrite}
          isPending={isPending}
          onMarkOrdered={handleMarkOrdered}
          onReceive={openReceiveModal}
          onCancel={handleCancelPo}
        />
      )}

      <PoFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        suppliers={suppliers}
        warehouses={warehouses}
        variants={variants}
        supplierId={supplierId}
        onSupplierIdChange={setSupplierId}
        warehouseId={warehouseId}
        onWarehouseIdChange={setWarehouseId}
        notes={notes}
        onNotesChange={setNotes}
        lines={lines}
        onAddLine={addLine}
        onUpdateLine={updateLine}
        onRemoveLine={removeLine}
        isPending={isPending}
        onSubmit={handleCreatePo}
      />

      <PoReceiveDialog
        receivePo={receivePo}
        onClose={() => setReceivePo(null)}
        receiveQtys={receiveQtys}
        onReceiveQtyChange={(itemId, qty) =>
          setReceiveQtys((prev) => ({ ...prev, [itemId]: qty }))
        }
        receiveNote={receiveNote}
        onReceiveNoteChange={setReceiveNote}
        isPending={isPending}
        onSubmit={handleReceiveSubmit}
      />
    </div>
  );
}
