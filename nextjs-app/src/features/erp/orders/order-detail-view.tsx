'use client';

import { useRef, useState, useTransition, type ReactElement } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

import {
  createShipmentAction,
  updateOrderStatusAction,
  type OrderStatusValue,
} from '@/features/erp/orders.actions';
import { OrderItemsCard } from '@/features/erp/orders/order-items-card';
import { OrderReturnDialog } from '@/features/erp/orders/order-return-panel';
import {
  CreateShipmentDialog,
  OrderShipmentsPanel,
} from '@/features/erp/orders/order-shipments-panel';
import { OrderStatusActions } from '@/features/erp/orders/order-status-actions';
import type { VendorOrder, WarehouseItem } from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import { StatusBadge } from '@/shared/ui/status-badge';

export interface OrderDetailViewProps {
  readonly vendorId: string;
  readonly vendorName: string;
  readonly order: VendorOrder;
  readonly warehouses: readonly WarehouseItem[];
  readonly canFulfill: boolean;
  readonly canShip: boolean;
  readonly canManageReturns: boolean;
}

export function OrderDetailView({
  vendorId,
  vendorName,
  order,
  warehouses,
  canFulfill,
  canShip,
  canManageReturns,
}: OrderDetailViewProps): ReactElement {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Shipment modal state
  const [shipmentOpen, setShipmentOpen] = useState(false);
  const shipmentIdempotencyRef = useRef<{
    fingerprint: string;
    key: string;
  } | null>(null);
  const [warehouseId, setWarehouseId] = useState(
    warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id ?? ''
  );
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [notes, setNotes] = useState('');

  const getShipmentIdempotencyKey = (fingerprint: string): string => {
    if (
      !shipmentIdempotencyRef.current ||
      shipmentIdempotencyRef.current.fingerprint !== fingerprint
    ) {
      shipmentIdempotencyRef.current = {
        fingerprint,
        key: crypto.randomUUID(),
      };
    }
    return shipmentIdempotencyRef.current.key;
  };

  // Return modal state
  const [returnOpen, setReturnOpen] = useState(false);
  const [restock, setRestock] = useState(true);

  const handleStatusChange = (nextStatus: OrderStatusValue): void => {
    startTransition(async () => {
      const res = await updateOrderStatusAction({
        vendorId,
        orderId: order.id,
        status: nextStatus,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Order updated to ${nextStatus}`);
      router.refresh();
    });
  };

  const handleCreateShipment = (): void => {
    if (!carrier.trim() || !trackingNumber.trim()) {
      toast.error('Carrier and tracking number are required.');
      return;
    }
    const fingerprint = [
      order.id,
      warehouseId,
      carrier.trim(),
      trackingNumber.trim(),
      trackingUrl.trim(),
      notes.trim(),
    ].join('::');
    const idempotencyKey = getShipmentIdempotencyKey(fingerprint);

    startTransition(async () => {
      const res = await createShipmentAction({
        vendorId,
        orderId: order.id,
        warehouseId: warehouseId || undefined,
        carrier,
        trackingNumber,
        trackingUrl: trackingUrl || undefined,
        notes: notes || undefined,
        idempotencyKey,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Shipment created and order marked shipped.');
      setShipmentOpen(false);
      shipmentIdempotencyRef.current = null;
      setCarrier('');
      setTrackingNumber('');
      setTrackingUrl('');
      setNotes('');
      router.refresh();
    });
  };

  const handleReturnDecision = (
    decision: 'return_approved' | 'return_rejected'
  ): void => {
    startTransition(async () => {
      const res = await updateOrderStatusAction({
        vendorId,
        orderId: order.id,
        status: decision,
        restock: decision === 'return_approved' ? restock : false,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        decision === 'return_approved' ? 'Return approved' : 'Return rejected'
      );
      setReturnOpen(false);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href="/dashboard/orders">
              <ArrowLeft className="mr-1.5 size-4" />
              Back to Orders
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-2xl font-bold tracking-tight">
              Order #{order.id.slice(0, 8)}
            </h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="text-xs text-muted-foreground">
            Placed on {new Date(order.createdAt).toLocaleString()}
          </p>
        </div>

        <OrderStatusActions
          status={order.status}
          canFulfill={canFulfill}
          canShip={canShip}
          canManageReturns={canManageReturns}
          isPending={isPending}
          onPrint={() => window.print()}
          onOpenShipment={() => {
            shipmentIdempotencyRef.current = null;
            setShipmentOpen(true);
          }}
          onOpenReturn={() => setReturnOpen(true)}
          onStatusChange={handleStatusChange}
        />
      </div>

      {/* Print-only Packing Slip Header */}
      <div className="hidden border-b border-border pb-4 print:block">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold">{vendorName}</h1>
            <p className="text-xs text-muted-foreground">
              Packing Slip &amp; Order Invoice
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="font-mono font-bold">Order #{order.id.slice(0, 8)}</p>
            <p>{new Date(order.createdAt).toLocaleDateString()}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <OrderItemsCard order={order} />
        <OrderShipmentsPanel order={order} />
      </div>

      <CreateShipmentDialog
        open={shipmentOpen}
        onOpenChange={setShipmentOpen}
        warehouses={warehouses}
        warehouseId={warehouseId}
        onWarehouseIdChange={setWarehouseId}
        carrier={carrier}
        onCarrierChange={setCarrier}
        trackingNumber={trackingNumber}
        onTrackingNumberChange={setTrackingNumber}
        trackingUrl={trackingUrl}
        onTrackingUrlChange={setTrackingUrl}
        notes={notes}
        onNotesChange={setNotes}
        isPending={isPending}
        onSubmit={handleCreateShipment}
      />

      <OrderReturnDialog
        open={returnOpen}
        onOpenChange={setReturnOpen}
        restock={restock}
        onRestockChange={setRestock}
        isPending={isPending}
        onDecision={handleReturnDecision}
      />
    </div>
  );
}
