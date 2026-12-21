'use client';

import type { ReactElement } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';

import type { VendorOrder, WarehouseItem } from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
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
import { StatusBadge } from '@/shared/ui/status-badge';
import { Textarea } from '@/shared/ui/textarea';

export interface OrderShipmentsPanelProps {
  readonly order: VendorOrder;
}

export function OrderShipmentsPanel({
  order,
}: OrderShipmentsPanelProps): ReactElement {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Customer &amp; Shipping</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            {order.buyer?.email ? (
              <Link
                href={`/dashboard/customers?q=${encodeURIComponent(order.buyer.email)}`}
                className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary hover:underline print:no-underline"
              >
                {order.buyer.name || 'Customer'}
                <ExternalLink className="size-3 text-muted-foreground print:hidden" />
              </Link>
            ) : (
              <p className="font-medium text-foreground">
                {order.buyer?.name || 'Customer'}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {order.buyer?.email ?? '—'}
            </p>
          </div>
          {order.shippingAddress ? (
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">
                {order.shippingAddress.fullName}
              </p>
              <p>{order.shippingAddress.line1}</p>
              {order.shippingAddress.line2 ? (
                <p>{order.shippingAddress.line2}</p>
              ) : null}
              <p>
                {[
                  order.shippingAddress.city,
                  order.shippingAddress.state,
                  order.shippingAddress.postalCode,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p>{order.shippingAddress.country}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="print:hidden">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Shipments</CardTitle>
          <Link
            href="/dashboard/inventory/movements?reason=order_ship"
            className="text-xs font-medium text-primary hover:underline"
          >
            Stock Ledger
          </Link>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {(order.shipments ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No shipments recorded yet.
            </p>
          ) : (
            order.shipments?.map((s) => {
              const safeTrackingUrl =
                s.trackingUrl && /^https?:\/\//i.test(s.trackingUrl)
                  ? s.trackingUrl
                  : null;
              return (
                <div
                  key={s.id}
                  className="rounded-lg border border-border p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-medium text-foreground">
                    <span>{s.carrier}</span>
                    {safeTrackingUrl ? (
                      <a
                        href={safeTrackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-primary hover:underline"
                      >
                        {s.trackingNumber}
                        <ExternalLink className="size-3" />
                      </a>
                    ) : (
                      <span className="font-mono">{s.trackingNumber}</span>
                    )}
                  </div>
                  {s.warehouse ? (
                    <p className="mt-1 text-muted-foreground">
                      Warehouse:{' '}
                      <Link
                        href={`/dashboard/inventory?warehouseId=${encodeURIComponent(s.warehouse.id)}`}
                        className="hover:text-primary hover:underline"
                      >
                        {s.warehouse.name} ({s.warehouse.code})
                      </Link>
                    </p>
                  ) : null}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card className="print:hidden">
        <CardHeader>
          <CardTitle className="text-base">Status History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          {(order.statusHistory ?? []).length === 0 ? (
            <p className="text-muted-foreground">No history recorded.</p>
          ) : (
            order.statusHistory?.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 border-b border-border/60 pb-2 last:border-0 last:pb-0"
              >
                <StatusBadge status={entry.toStatus} />
                <span className="text-muted-foreground tabular-nums">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export interface CreateShipmentDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly warehouses: readonly WarehouseItem[];
  readonly warehouseId: string;
  readonly onWarehouseIdChange: (value: string) => void;
  readonly carrier: string;
  readonly onCarrierChange: (value: string) => void;
  readonly trackingNumber: string;
  readonly onTrackingNumberChange: (value: string) => void;
  readonly trackingUrl: string;
  readonly onTrackingUrlChange: (value: string) => void;
  readonly notes: string;
  readonly onNotesChange: (value: string) => void;
  readonly isPending: boolean;
  readonly onSubmit: () => void;
}

export function CreateShipmentDialog({
  open,
  onOpenChange,
  warehouses,
  warehouseId,
  onWarehouseIdChange,
  carrier,
  onCarrierChange,
  trackingNumber,
  onTrackingNumberChange,
  trackingUrl,
  onTrackingUrlChange,
  notes,
  onNotesChange,
  isPending,
  onSubmit,
}: CreateShipmentDialogProps): ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Shipment</DialogTitle>
          <DialogDescription>
            Dispatch items from a warehouse and record carrier tracking.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ship-warehouse">Warehouse</Label>
            <Select value={warehouseId} onValueChange={onWarehouseIdChange}>
              <SelectTrigger id="ship-warehouse">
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
          <div className="space-y-1.5">
            <Label htmlFor="ship-carrier">Carrier</Label>
            <Input
              id="ship-carrier"
              value={carrier}
              onChange={(e) => onCarrierChange(e.target.value)}
              placeholder="DHL, FedEx, Aramex..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ship-tracking">Tracking Number</Label>
            <Input
              id="ship-tracking"
              value={trackingNumber}
              onChange={(e) => onTrackingNumberChange(e.target.value)}
              placeholder="TRK-123456789"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ship-url">Tracking URL (optional)</Label>
            <Input
              id="ship-url"
              value={trackingUrl}
              onChange={(e) => onTrackingUrlChange(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ship-notes">Notes (optional)</Label>
            <Textarea
              id="ship-notes"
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
            {isPending ? 'Creating...' : 'Create Shipment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
