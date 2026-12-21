'use client';

import type { ReactElement } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  History,
  PackageCheck,
  XCircle,
} from 'lucide-react';

import type { PurchaseOrderItem } from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { StatusBadge } from '@/shared/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

function formatCurrency(val: number | string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number(val ?? 0));
}

export interface PurchaseOrdersTableProps {
  readonly purchaseOrders: readonly PurchaseOrderItem[];
  readonly canWrite: boolean;
  readonly isPending: boolean;
  readonly onMarkOrdered: (poId: string) => void;
  readonly onReceive: (po: PurchaseOrderItem) => void;
  readonly onCancel: (poId: string) => void;
}

export function PurchaseOrdersTable({
  purchaseOrders,
  canWrite,
  isPending,
  onMarkOrdered,
  onReceive,
  onCancel,
}: PurchaseOrdersTableProps): ReactElement {
  return (
    <Card>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PO #</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Warehouse</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total Cost</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchaseOrders.map((po) => (
                <TableRow key={po.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {po.poNumber}
                  </TableCell>
                  <TableCell className="text-sm">
                    <Link
                      href="/dashboard/inventory/suppliers"
                      className="hover:text-primary hover:underline"
                    >
                      {po.supplier?.name ?? '—'}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <Link
                      href={`/dashboard/inventory?warehouseId=${encodeURIComponent(po.warehouseId)}`}
                      className="hover:text-primary hover:underline"
                    >
                      {po.warehouse?.name ?? '—'}{' '}
                      {po.warehouse ? `(${po.warehouse.code})` : ''}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={po.status} />
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatCurrency(po.totalCost)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {po.status === 'received' ||
                      po.status === 'partially_received' ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          asChild
                          title="View stock receipt movements"
                        >
                          <Link
                            href={`/dashboard/inventory/movements?warehouseId=${encodeURIComponent(po.warehouseId)}&reason=po_receive`}
                          >
                            <History className="size-3.5" />
                          </Link>
                        </Button>
                      ) : null}
                      {canWrite ? (
                        <>
                          {po.status === 'draft' ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() => onMarkOrdered(po.id)}
                            >
                              <CheckCircle2 className="mr-1 size-3.5" />
                              Mark Ordered
                            </Button>
                          ) : null}
                          {po.status === 'ordered' ||
                          po.status === 'partially_received' ? (
                            <Button
                              type="button"
                              size="sm"
                              disabled={isPending}
                              onClick={() => onReceive(po)}
                            >
                              <PackageCheck className="mr-1 size-3.5" />
                              Receive Goods
                            </Button>
                          ) : null}
                          {po.status === 'draft' || po.status === 'ordered' ? (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              disabled={isPending}
                              onClick={() => onCancel(po.id)}
                              aria-label={`Cancel ${po.poNumber}`}
                            >
                              <XCircle className="size-4 text-destructive" />
                            </Button>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
