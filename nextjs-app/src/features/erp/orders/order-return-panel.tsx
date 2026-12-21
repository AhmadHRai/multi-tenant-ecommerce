'use client';

import type { ReactElement } from 'react';

import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Switch } from '@/shared/ui/switch';

export interface OrderReturnDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly restock: boolean;
  readonly onRestockChange: (value: boolean) => void;
  readonly isPending: boolean;
  readonly onDecision: (decision: 'return_approved' | 'return_rejected') => void;
}

export function OrderReturnDialog({
  open,
  onOpenChange,
  restock,
  onRestockChange,
  isPending,
  onDecision,
}: OrderReturnDialogProps): ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manage Return Request</DialogTitle>
          <DialogDescription>
            Approve or reject the customer&apos;s return request.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <p className="text-sm font-medium">Restock returned items</p>
            <p className="text-xs text-muted-foreground">
              Increment warehouse on-hand inventory when approved
            </p>
          </div>
          <Switch checked={restock} onCheckedChange={onRestockChange} />
        </div>
        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={() => onDecision('return_rejected')}
          >
            Reject Return
          </Button>
          <Button
            type="button"
            disabled={isPending}
            onClick={() => onDecision('return_approved')}
          >
            Approve Return
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
