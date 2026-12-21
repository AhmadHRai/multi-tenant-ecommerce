'use client';

import type { ReactElement } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import type {
  SupplierItem,
  VendorVariantOption,
  WarehouseItem,
} from '@/features/erp/types';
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

export interface DraftPoLine {
  readonly key: string;
  readonly variantId: string;
  readonly quantityOrdered: number;
  readonly unitCost: number;
}

export interface PoFormDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly suppliers: readonly SupplierItem[];
  readonly warehouses: readonly WarehouseItem[];
  readonly variants: readonly VendorVariantOption[];
  readonly supplierId: string;
  readonly onSupplierIdChange: (value: string) => void;
  readonly warehouseId: string;
  readonly onWarehouseIdChange: (value: string) => void;
  readonly notes: string;
  readonly onNotesChange: (value: string) => void;
  readonly lines: readonly DraftPoLine[];
  readonly onAddLine: () => void;
  readonly onUpdateLine: (
    key: string,
    patch: Partial<Omit<DraftPoLine, 'key'>>
  ) => void;
  readonly onRemoveLine: (key: string) => void;
  readonly isPending: boolean;
  readonly onSubmit: () => void;
}

export function PoFormDialog({
  open,
  onOpenChange,
  suppliers,
  warehouses,
  variants,
  supplierId,
  onSupplierIdChange,
  warehouseId,
  onWarehouseIdChange,
  notes,
  onNotesChange,
  lines,
  onAddLine,
  onUpdateLine,
  onRemoveLine,
  isPending,
  onSubmit,
}: PoFormDialogProps): ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create Purchase Order</DialogTitle>
          <DialogDescription>
            Select supplier, destination warehouse, and line items to order.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Supplier</Label>
              <Select value={supplierId} onValueChange={onSupplierIdChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select supplier" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Destination Warehouse</Label>
              <Select value={warehouseId} onValueChange={onWarehouseIdChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select warehouse" />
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
              <Label>Line Items</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onAddLine}
              >
                <Plus className="mr-1 size-3.5" />
                Add Line
              </Button>
            </div>

            <div className="space-y-2">
              {lines.map((line) => (
                <div
                  key={line.key}
                  className="grid grid-cols-12 items-center gap-2"
                >
                  <div className="col-span-6">
                    <Select
                      value={line.variantId}
                      onValueChange={(v) => {
                        const found = variants.find((x) => x.variantId === v);
                        onUpdateLine(line.key, {
                          variantId: v,
                          unitCost: found?.costPrice ?? line.unitCost,
                        });
                      }}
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
                  <div className="col-span-2">
                    <Input
                      type="number"
                      min={1}
                      value={line.quantityOrdered}
                      onChange={(e) =>
                        onUpdateLine(line.key, {
                          quantityOrdered: Math.max(
                            1,
                            Number.parseInt(e.target.value, 10) || 1
                          ),
                        })
                      }
                      aria-label="Quantity"
                    />
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={line.unitCost}
                      onChange={(e) =>
                        onUpdateLine(line.key, {
                          unitCost: Math.max(
                            0,
                            Number.parseFloat(e.target.value) || 0
                          ),
                        })
                      }
                      aria-label="Unit Cost"
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    {lines.length > 1 ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => onRemoveLine(line.key)}
                        aria-label="Remove line"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="po-notes">Notes (optional)</Label>
            <Textarea
              id="po-notes"
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="button" disabled={isPending} onClick={onSubmit}>
            {isPending ? 'Creating...' : 'Create Purchase Order'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
