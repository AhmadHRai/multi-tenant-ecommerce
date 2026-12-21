'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Boxes, History, Plus, Star, Trash2, Warehouse } from 'lucide-react';
import { toast } from 'sonner';

import {
  createWarehouseAction,
  deleteWarehouseAction,
  updateWarehouseAction,
} from '@/features/erp/warehouses.actions';
import type { WarehouseItem } from '@/features/erp/types';
import { Badge } from '@/shared/ui/badge';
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
import { StatusBadge } from '@/shared/ui/status-badge';
import { Switch } from '@/shared/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

export function WarehousesView({
  vendorId,
  warehouses,
  canWrite,
}: {
  readonly vendorId: string;
  readonly warehouses: readonly WarehouseItem[];
  readonly canWrite: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const handleCreate = () => {
    if (!name.trim() || !code.trim()) {
      toast.error('Warehouse name and code are required.');
      return;
    }
    startTransition(async () => {
      const res = await createWarehouseAction({
        vendorId,
        name,
        code,
        city: city || undefined,
        country: country || undefined,
        isDefault,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Warehouse created');
      setCreateOpen(false);
      setName('');
      setCode('');
      setCity('');
      setCountry('');
      setIsDefault(false);
      router.refresh();
    });
  };

  const handleSetDefault = (warehouseId: string) => {
    startTransition(async () => {
      const res = await updateWarehouseAction({
        vendorId,
        warehouseId,
        isDefault: true,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Default warehouse updated');
      router.refresh();
    });
  };

  const handleDelete = (warehouseId: string) => {
    startTransition(async () => {
      const res = await deleteWarehouseAction({ vendorId, warehouseId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Warehouse deleted');
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Warehouses"
        description="Manage fulfillment locations and set your default dispatch warehouse."
        actions={
          canWrite ? (
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 size-4" />
              Add Warehouse
            </Button>
          ) : null
        }
      />

      {warehouses.length === 0 ? (
        <EmptyState
          icon={<Warehouse className="size-6" />}
          title="No warehouses configured"
          description="Create your first warehouse to track per-location stock."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {warehouses.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <span>{w.name}</span>
                          {w.isDefault ? (
                            <Badge variant="secondary" className="text-[11px]">
                              Default
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {w.code}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {[w.address?.city, w.address?.country]
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={w.isActive ? 'active' : 'suspended'}
                          label={w.isActive ? 'Active' : 'Inactive'}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            asChild
                            title="View stock levels in this warehouse"
                          >
                            <Link
                              href={`/dashboard/inventory?warehouseId=${encodeURIComponent(w.id)}`}
                            >
                              <Boxes className="mr-1 size-3.5" />
                              Stock
                            </Link>
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-8"
                            asChild
                            title="View movements for this warehouse"
                          >
                            <Link
                              href={`/dashboard/inventory/movements?warehouseId=${encodeURIComponent(w.id)}`}
                            >
                              <History className="size-3.5" />
                            </Link>
                          </Button>
                          {canWrite ? (
                            <>
                              {!w.isDefault ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isPending}
                                  onClick={() => handleSetDefault(w.id)}
                                >
                                  <Star className="mr-1 size-3.5" />
                                  Set Default
                                </Button>
                              ) : null}
                              {!w.isDefault ? (
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  disabled={isPending}
                                  onClick={() => handleDelete(w.id)}
                                  aria-label={`Delete ${w.name}`}
                                >
                                  <Trash2 className="size-4 text-destructive" />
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
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Warehouse</DialogTitle>
            <DialogDescription>
              Create a new inventory location for your store.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wh-name">Name</Label>
              <Input
                id="wh-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Riyadh Central Hub"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wh-code">Code</Label>
              <Input
                id="wh-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="RUH-01"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="wh-city">City</Label>
                <Input
                  id="wh-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wh-country">Country</Label>
                <Input
                  id="wh-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <Label htmlFor="wh-default" className="text-sm font-medium">
                Set as default warehouse
              </Label>
              <Switch
                id="wh-default"
                checked={isDefault}
                onCheckedChange={setIsDefault}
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
              {isPending ? 'Creating...' : 'Create Warehouse'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
