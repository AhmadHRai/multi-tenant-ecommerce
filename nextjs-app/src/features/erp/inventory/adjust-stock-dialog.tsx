'use client';

import type { ReactElement } from 'react';

import type { StockMovementReasonValue } from '@/features/erp/inventory.actions';
import type { InventoryLevelItem } from '@/features/erp/types';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';

const ADJUST_REASONS: readonly {
  readonly value: StockMovementReasonValue;
  readonly label: string;
}[] = [
  { value: 'cycle_count', label: 'Cycle Count' },
  { value: 'correction', label: 'Correction' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'lost', label: 'Lost' },
  { value: 'found', label: 'Found' },
];

export interface AdjustStockDialogProps {
  readonly target: InventoryLevelItem | null;
  readonly onClose: () => void;
  readonly mode: 'delta' | 'cycle_count';
  readonly onModeChange: (mode: 'delta' | 'cycle_count') => void;
  readonly deltaStr: string;
  readonly onDeltaStrChange: (value: string) => void;
  readonly cycleTargetStr: string;
  readonly onCycleTargetStrChange: (value: string) => void;
  readonly reason: StockMovementReasonValue;
  readonly onReasonChange: (value: StockMovementReasonValue) => void;
  readonly reorderPointStr: string;
  readonly onReorderPointStrChange: (value: string) => void;
  readonly note: string;
  readonly onNoteChange: (value: string) => void;
  readonly isPending: boolean;
  readonly onSubmit: () => void;
}

export function AdjustStockDialog({
  target,
  onClose,
  mode,
  onModeChange,
  deltaStr,
  onDeltaStrChange,
  cycleTargetStr,
  onCycleTargetStrChange,
  reason,
  onReasonChange,
  reorderPointStr,
  onReorderPointStrChange,
  note,
  onNoteChange,
  isPending,
  onSubmit,
}: AdjustStockDialogProps): ReactElement {
  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust Stock / Cycle Count</DialogTitle>
          <DialogDescription>
            {target
              ? `${target.variant.sku} · ${target.warehouse.name} (Current On-Hand: ${target.onHand})`
              : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={mode === 'delta' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onModeChange('delta')}
            >
              Relative Delta (+/-)
            </Button>
            <Button
              type="button"
              variant={mode === 'cycle_count' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onModeChange('cycle_count')}
            >
              Cycle Count Target
            </Button>
          </div>

          {mode === 'delta' ? (
            <div className="space-y-1.5">
              <Label htmlFor="adj-delta">Quantity Change (+/-)</Label>
              <Input
                id="adj-delta"
                type="number"
                value={deltaStr}
                onChange={(e) => onDeltaStrChange(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="adj-cycle">Counted On-Hand Quantity</Label>
              <Input
                id="adj-cycle"
                type="number"
                min={0}
                value={cycleTargetStr}
                onChange={(e) => onCycleTargetStrChange(e.target.value)}
              />
            </div>
          )}

          {mode === 'delta' ? (
            <div className="space-y-1.5">
              <Label htmlFor="adj-reason">Reason</Label>
              <Select
                value={reason}
                onValueChange={(v) =>
                  onReasonChange(v as StockMovementReasonValue)
                }
              >
                <SelectTrigger id="adj-reason">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADJUST_REASONS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="adj-reorder">Reorder Point</Label>
            <Input
              id="adj-reorder"
              type="number"
              min={0}
              value={reorderPointStr}
              onChange={(e) => onReorderPointStrChange(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-note">Note (optional)</Label>
            <Textarea
              id="adj-note"
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={isPending} onClick={onSubmit}>
            {isPending ? 'Saving...' : 'Apply Adjustment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
