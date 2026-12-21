'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClipboardList, Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { toast } from 'sonner';

import {
  createSupplierAction,
  deleteSupplierAction,
  updateSupplierAction,
} from '@/features/erp/purchasing.actions';
import type { SupplierItem } from '@/features/erp/types';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

export function SuppliersView({
  vendorId,
  suppliers,
  canWrite,
}: {
  readonly vendorId: string;
  readonly suppliers: readonly SupplierItem[];
  readonly canWrite: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierItem | null>(null);
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [leadTimeStr, setLeadTimeStr] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setContactName('');
    setEmail('');
    setPhone('');
    setLeadTimeStr('');
    setPaymentTerms('');
    setDialogOpen(true);
  };

  const openEdit = (supplier: SupplierItem) => {
    setEditing(supplier);
    setName(supplier.name);
    setContactName(supplier.contactName ?? '');
    setEmail(supplier.email ?? '');
    setPhone(supplier.phone ?? '');
    setLeadTimeStr(
      supplier.leadTimeDays != null ? String(supplier.leadTimeDays) : ''
    );
    setPaymentTerms(supplier.paymentTerms ?? '');
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast.error('Supplier name is required.');
      return;
    }
    const leadTimeDays = leadTimeStr.trim()
      ? Number.parseInt(leadTimeStr, 10)
      : undefined;

    startTransition(async () => {
      const res = editing
        ? await updateSupplierAction({
            vendorId,
            supplierId: editing.id,
            name,
            contactName: contactName || undefined,
            email: email || undefined,
            phone: phone || undefined,
            leadTimeDays: Number.isNaN(leadTimeDays) ? undefined : leadTimeDays,
            paymentTerms: paymentTerms || undefined,
          })
        : await createSupplierAction({
            vendorId,
            name,
            contactName: contactName || undefined,
            email: email || undefined,
            phone: phone || undefined,
            leadTimeDays: Number.isNaN(leadTimeDays) ? undefined : leadTimeDays,
            paymentTerms: paymentTerms || undefined,
          });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(editing ? 'Supplier updated' : 'Supplier created');
      setDialogOpen(false);
      router.refresh();
    });
  };

  const handleDelete = (supplierId: string) => {
    startTransition(async () => {
      const res = await deleteSupplierAction({ vendorId, supplierId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Supplier deleted');
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers"
        description="Maintain your vendor supplier directory, lead times, and payment terms."
        actions={
          canWrite ? (
            <Button type="button" size="sm" onClick={openCreate}>
              <Plus className="mr-1.5 size-4" />
              Add Supplier
            </Button>
          ) : null
        }
      />

      {suppliers.length === 0 ? (
        <EmptyState
          icon={<Truck className="size-6" />}
          title="No suppliers yet"
          description="Add a supplier to start issuing Purchase Orders."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Lead Time</TableHead>
                    <TableHead>Payment Terms</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suppliers.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        <div>{s.contactName || '—'}</div>
                        <div>{s.email || s.phone || ''}</div>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {s.leadTimeDays != null ? `${s.leadTimeDays} days` : '—'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {s.paymentTerms || '—'}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={s.isActive ? 'active' : 'suspended'}
                          label={s.isActive ? 'Active' : 'Inactive'}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            asChild
                            title="Create a Purchase Order with this supplier"
                          >
                            <Link
                              href={`/dashboard/inventory/purchase-orders?create=1&supplierId=${encodeURIComponent(s.id)}`}
                            >
                              <ClipboardList className="mr-1 size-3.5" />
                              New PO
                            </Link>
                          </Button>
                          {canWrite ? (
                            <>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                onClick={() => openEdit(s)}
                                aria-label={`Edit ${s.name}`}
                              >
                                <Pencil className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                disabled={isPending}
                                onClick={() => handleDelete(s.id)}
                                aria-label={`Delete ${s.name}`}
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Edit Supplier' : 'Add Supplier'}
            </DialogTitle>
            <DialogDescription>
              Supplier details used on purchase orders.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sup-name">Company Name</Label>
              <Input
                id="sup-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Acme Wholesale Co."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sup-contact">Contact Name</Label>
                <Input
                  id="sup-contact"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sup-email">Email</Label>
                <Input
                  id="sup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sup-phone">Phone</Label>
                <Input
                  id="sup-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sup-lead">Lead Time (days)</Label>
                <Input
                  id="sup-lead"
                  type="number"
                  min={0}
                  value={leadTimeStr}
                  onChange={(e) => setLeadTimeStr(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sup-terms">Payment Terms</Label>
              <Input
                id="sup-terms"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="Net 30"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" disabled={isPending} onClick={handleSave}>
              {isPending ? 'Saving...' : 'Save Supplier'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
