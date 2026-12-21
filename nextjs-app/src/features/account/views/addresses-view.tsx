'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Edit2,
  Loader2,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import {
  deleteAddressAction,
  setDefaultAddressAction,
  updateAddressAction,
} from '@/features/account/actions';
import { createAddressAction } from '@/features/checkout/actions';
import type { AddressItem, CreateAddressInput } from '@/features/checkout/types';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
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

export interface AddressesViewProps {
  readonly initialAddresses: readonly AddressItem[];
}

interface AddressFormState {
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

const EMPTY_FORM: AddressFormState = {
  label: 'Home',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'US',
  isDefault: false,
};

function toFormState(address: AddressItem): AddressFormState {
  return {
    label: address.label,
    fullName: address.fullName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 ?? '',
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
    isDefault: address.isDefault,
  };
}

export function AddressesView({ initialAddresses }: AddressesViewProps) {
  const router = useRouter();
  const [prevInitialAddresses, setPrevInitialAddresses] =
    useState<readonly AddressItem[]>(initialAddresses);
  const [addresses, setAddresses] =
    useState<readonly AddressItem[]>(initialAddresses);

  if (initialAddresses !== prevInitialAddresses) {
    setPrevInitialAddresses(initialAddresses);
    setAddresses(initialAddresses);
  }
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressFormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<AddressItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isSaving, startSave] = useTransition();

  function openCreateDialog() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      isDefault: addresses.length === 0,
    });
    setDialogOpen(true);
  }

  function openEditDialog(address: AddressItem) {
    setEditingId(address.id);
    setForm(toFormState(address));
    setDialogOpen(true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const payload: CreateAddressInput = {
      label: form.label.trim() || 'Home',
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      line1: form.line1.trim(),
      line2: form.line2.trim() || undefined,
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      country: form.country.trim(),
      isDefault: form.isDefault,
    };

    if (
      !payload.fullName ||
      !payload.phone ||
      !payload.line1 ||
      !payload.city ||
      !payload.state ||
      !payload.postalCode ||
      !payload.country
    ) {
      toast.error('Please fill in all required address fields.');
      return;
    }

    startSave(async () => {
      if (editingId) {
        const result = await updateAddressAction(editingId, payload);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setAddresses((prev) =>
          prev.map((addr) => {
            if (addr.id === editingId) {
              return result.data;
            }
            return payload.isDefault ? { ...addr, isDefault: false } : addr;
          })
        );
        toast.success('Address updated.');
      } else {
        const result = await createAddressAction(payload);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setAddresses((prev) => [
          result.data,
          ...(payload.isDefault
            ? prev.map((addr) => ({ ...addr, isDefault: false }))
            : prev),
        ]);
        toast.success('Address added.');
      }

      setDialogOpen(false);
      router.refresh();
    });
  }

  async function handleSetDefault(addressId: string) {
    setBusyId(addressId);
    try {
      const result = await setDefaultAddressAction(addressId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setAddresses((prev) =>
        prev.map((addr) => ({
          ...addr,
          isDefault: addr.id === addressId,
        }))
      );
      toast.success('Default shipping address updated.');
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setBusyId(targetId);
    try {
      const result = await deleteAddressAction(targetId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setAddresses((prev) => prev.filter((addr) => addr.id !== targetId));
      setDeleteTarget(null);
      toast.success('Address deleted.');
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved Addresses"
        description="Manage your delivery addresses and choose a default for faster checkout."
        actions={
          <Button type="button" onClick={openCreateDialog} className="gap-1.5">
            <Plus className="size-4" />
            <span>Add Address</span>
          </Button>
        }
      />

      {addresses.length === 0 ? (
        <EmptyState
          icon={<MapPin className="size-6" />}
          title="No saved addresses"
          description="Add a shipping address so you can check out quickly across multiple vendors."
          action={
            <Button type="button" onClick={openCreateDialog} className="gap-1.5">
              <Plus className="size-4" />
              <span>Add Address</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {addresses.map((address) => {
            const isBusy = busyId === address.id;
            return (
              <Card
                key={address.id}
                className="rounded-2xl border-border bg-card"
              >
                <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="font-medium">
                          {address.label}
                        </Badge>
                        {address.isDefault ? (
                          <Badge className="gap-1 text-[11px]">
                            <CheckCircle2 className="size-3" />
                            Default
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    <div className="space-y-0.5 text-sm">
                      <p className="font-semibold text-foreground">
                        {address.fullName}
                      </p>
                      <p className="text-muted-foreground">{address.line1}</p>
                      {address.line2 ? (
                        <p className="text-muted-foreground">{address.line2}</p>
                      ) : null}
                      <p className="text-muted-foreground">
                        {address.city}, {address.state} {address.postalCode}
                      </p>
                      <p className="text-muted-foreground">{address.country}</p>
                      <p className="pt-1 text-xs text-muted-foreground">
                        {address.phone}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                    {!address.isDefault ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleSetDefault(address.id)}
                        className="text-xs"
                      >
                        {isBusy ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : null}
                        Set as Default
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => openEditDialog(address)}
                      className="gap-1.5 text-xs"
                    >
                      <Edit2 className="size-3.5" />
                      <span>Edit</span>
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(address)}
                      className="ml-auto gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                      <span>Delete</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingId ? 'Edit Address' : 'Add New Address'}
            </DialogTitle>
            <DialogDescription>
              Enter your shipping destination details below.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="addr-label">Label</Label>
                <Input
                  id="addr-label"
                  value={form.label}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, label: e.target.value }))
                  }
                  placeholder="Home, Work, etc."
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addr-full-name">Full Name</Label>
                <Input
                  id="addr-full-name"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                  placeholder="Jane Doe"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="addr-phone">Phone Number</Label>
              <Input
                id="addr-phone"
                type="tel"
                value={form.phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="+1 555 0100"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="addr-line1">Address Line 1</Label>
              <Input
                id="addr-line1"
                value={form.line1}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, line1: e.target.value }))
                }
                placeholder="123 Market St"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="addr-line2">Address Line 2 (optional)</Label>
              <Input
                id="addr-line2"
                value={form.line2}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, line2: e.target.value }))
                }
                placeholder="Apt, Suite, Floor"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="addr-city">City</Label>
                <Input
                  id="addr-city"
                  value={form.city}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, city: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addr-state">State / Region</Label>
                <Input
                  id="addr-state"
                  value={form.state}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, state: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="addr-postal">Postal Code</Label>
                <Input
                  id="addr-postal"
                  value={form.postalCode}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, postalCode: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addr-country">Country</Label>
                <Input
                  id="addr-country"
                  value={form.country}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, country: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="addr-default"
                checked={form.isDefault}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, isDefault: checked === true }))
                }
              />
              <Label htmlFor="addr-default" className="cursor-pointer text-sm">
                Set as my default shipping address
              </Label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving} className="gap-2">
                {isSaving ? <Loader2 className="size-4 animate-spin" /> : null}
                <span>{editingId ? 'Save Changes' : 'Save Address'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Address</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleteTarget?.label}
              &rdquo;? Past orders using this address will keep their saved
              shipping snapshot.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busyId !== null}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busyId !== null}
              onClick={() => void handleConfirmDelete()}
              className="gap-2"
            >
              {busyId !== null ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              <span>Delete Address</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
