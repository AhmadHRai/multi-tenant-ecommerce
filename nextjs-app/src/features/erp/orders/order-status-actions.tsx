'use client';

import type { ReactElement } from 'react';
import { Printer, RotateCcw, Truck } from 'lucide-react';

import type { OrderStatusValue } from '@/features/erp/orders.actions';
import { Button } from '@/shared/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

const NEXT_STATUS_OPTIONS: readonly {
  readonly value: OrderStatusValue;
  readonly label: string;
}[] = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'packed', label: 'Packed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export interface OrderStatusActionsProps {
  readonly status: string;
  readonly canFulfill: boolean;
  readonly canShip: boolean;
  readonly canManageReturns: boolean;
  readonly isPending: boolean;
  readonly onPrint: () => void;
  readonly onOpenShipment: () => void;
  readonly onOpenReturn: () => void;
  readonly onStatusChange: (nextStatus: OrderStatusValue) => void;
}

export function OrderStatusActions({
  status,
  canFulfill,
  canShip,
  canManageReturns,
  isPending,
  onPrint,
  onOpenShipment,
  onOpenReturn,
  onStatusChange,
}: OrderStatusActionsProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={onPrint}>
        <Printer className="mr-1.5 size-4" />
        Print Packing Slip
      </Button>

      {canShip ? (
        <Button type="button" size="sm" onClick={onOpenShipment}>
          <Truck className="mr-1.5 size-4" />
          Create Shipment
        </Button>
      ) : null}

      {canManageReturns && status === 'return_requested' ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onOpenReturn}
        >
          <RotateCcw className="mr-1.5 size-4" />
          Manage Return
        </Button>
      ) : null}

      {canFulfill ? (
        <Select
          value={status}
          onValueChange={(v) => onStatusChange(v as OrderStatusValue)}
          disabled={isPending}
        >
          <SelectTrigger className="h-9 w-40">
            <SelectValue placeholder="Update status" />
          </SelectTrigger>
          <SelectContent>
            {!NEXT_STATUS_OPTIONS.some((opt) => opt.value === status) ? (
              <SelectItem value={status} disabled>
                {status.replace(/_/g, ' ')}
              </SelectItem>
            ) : null}
            {NEXT_STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
    </div>
  );
}
