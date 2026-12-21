'use client';

import type { ReactElement } from 'react';

import type { PurchaseOrderItem } from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

export interface PoReceiveDialogProps {
  readonly receivePo: PurchaseOrderItem | null;
  readonly onClose: () => void;
  readonly receiveQtys: Readonly<Record<string, number>>;
  readonly onReceiveQtyChange: (itemId: string, qty: number) => void;
  readonly receiveNote: string;
  readonly onReceiveNoteChange: (value: string) => void;
  readonly isPending: boolean;
  readonly onSubmit: () => void;
}

export function PoReceiveDialog({
  receivePo,
  onClose,
  receiveQtys,
  onReceiveQtyChange,
  receiveNote,
  onReceiveNoteChange,
  isPending,
  onSubmit,
}: PoReceiveDialogProps): ReactElement {
  return (
    <Dialog
      open={Boolean(receivePo)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Receive Goods — {receivePo?.poNumber}</DialogTitle>
          <DialogDescription>
            Enter received quantities (supports partial or full receipt).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {receivePo?.items.map((item) => {
            const remaining = Math.max(
              0,
              item.quantityOrdered - item.quantityReceived
            );
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-semibold">
                    {item.variant?.sku ?? item.variantId}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Ordered: {item.quantityOrdered} · Received:{' '}
                    {item.quantityReceived} · Remaining: {remaining}
                  </p>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={remaining}
                  className="w-24"
                  value={receiveQtys[item.id] ?? 0}
                  onChange={(e) =>
                    onReceiveQtyChange(
                      item.id,
                      Math.max(
                        0,
                        Math.min(
                          remaining,
                          Number.parseInt(e.target.value, 10) || 0
                        )
                      )
                    )
                  }
                />
              </div>
            );
          })}

          <div className="space-y-1.5">
            <Label htmlFor="po-recv-note">Receipt Note (optional)</Label>
            <Input
              id="po-recv-note"
              value={receiveNote}
              onChange={(e) => onReceiveNoteChange(e.target.value)}
              placeholder="Received in good condition"
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={isPending} onClick={onSubmit}>
            {isPending ? 'Receiving...' : 'Confirm Receipt'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
