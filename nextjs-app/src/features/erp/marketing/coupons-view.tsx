'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus, TicketPercent, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import type { VendorCoupon } from '@/features/erp/marketing/types';
import {
  createCouponAction,
  deleteCouponAction,
  updateCouponAction,
} from '@/features/erp/marketing/actions';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { DataTable } from '@/shared/ui/data-table';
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
import { PageHeader } from '@/shared/ui/page-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { formatCurrency, formatDate, toDecimalNumber } from '@/shared/lib/format';

interface CouponsViewProps {
  readonly vendorId: string;
  readonly coupons: readonly VendorCoupon[];
  readonly canWrite: boolean;
}

interface CouponFormState {
  readonly id?: string;
  readonly code: string;
  readonly type: 'percentage' | 'fixed';
  readonly value: string;
  readonly minSubtotal: string;
  readonly startsAt: string;
  readonly expiresAt: string;
  readonly maxUses: string;
  readonly isActive: boolean;
}

const EMPTY_FORM: CouponFormState = {
  code: '',
  type: 'percentage',
  value: '10',
  minSubtotal: '',
  startsAt: '',
  expiresAt: '',
  maxUses: '',
  isActive: true,
};

function toDateInput(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function CouponsView({ vendorId, coupons, canWrite }: CouponsViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<CouponFormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<VendorCoupon | null>(null);

  const openCreate = (): void => {
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (coupon: VendorCoupon): void => {
    setForm({
      id: coupon.id,
      code: coupon.code,
      type: coupon.type,
      value: String(coupon.value),
      minSubtotal:
        coupon.minSubtotal !== null && coupon.minSubtotal !== undefined
          ? String(coupon.minSubtotal)
          : '',
      startsAt: toDateInput(coupon.startsAt),
      expiresAt: toDateInput(coupon.expiresAt),
      maxUses:
        coupon.maxUses !== null && coupon.maxUses !== undefined
          ? String(coupon.maxUses)
          : '',
      isActive: coupon.isActive,
    });
    setDialogOpen(true);
  };

  const handleSave = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!form.code.trim()) {
      toast.error('Coupon code is required.');
      return;
    }

    startTransition(async () => {
      const payload = {
        vendorId,
        code: form.code,
        type: form.type,
        value: toDecimalNumber(form.value),
        minSubtotal: form.minSubtotal
          ? toDecimalNumber(form.minSubtotal)
          : undefined,
        startsAt: form.startsAt
          ? new Date(form.startsAt).toISOString()
          : undefined,
        expiresAt: form.expiresAt
          ? new Date(form.expiresAt).toISOString()
          : undefined,
        maxUses: form.maxUses
          ? Math.max(1, Number.parseInt(form.maxUses, 10) || 1)
          : undefined,
        isActive: form.isActive,
      };

      const result = form.id
        ? await updateCouponAction({ ...payload, couponId: form.id })
        : await createCouponAction(payload);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(form.id ? 'Coupon updated.' : 'Coupon created.');
      setDialogOpen(false);
      router.refresh();
    });
  };

  const handleToggleActive = (coupon: VendorCoupon, next: boolean): void => {
    startTransition(async () => {
      const result = await updateCouponAction({
        vendorId,
        couponId: coupon.id,
        isActive: next,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `${coupon.code} ${next ? 'activated' : 'paused'}.`
      );
      router.refresh();
    });
  };

  const handleDelete = (): void => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const result = await deleteCouponAction({
        vendorId,
        couponId: target.id,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Coupon ${target.code} deleted.`);
      setDeleteTarget(null);
      router.refresh();
    });
  };

  const [now] = useState(() => Date.now());

  const columns: ColumnDef<VendorCoupon>[] = [
    {
      accessorKey: 'code',
      header: 'Code',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <TicketPercent className="size-4 text-primary" />
          <span className="font-mono font-semibold text-foreground">
            {row.original.code}
          </span>
        </div>
      ),
    },
    {
      id: 'discount',
      header: 'Discount',
      cell: ({ row }) => {
        const c = row.original;
        return (
          <div className="space-y-0.5">
            <p className="font-mono text-sm font-medium">
              {c.type === 'percentage'
                ? `${toDecimalNumber(c.value)}% OFF`
                : `${formatCurrency(c.value)} OFF`}
            </p>
            {c.minSubtotal ? (
              <p className="text-xs text-muted-foreground">
                Min. {formatCurrency(c.minSubtotal)}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      id: 'usage',
      header: 'Usage',
      cell: ({ row }) => {
        const c = row.original;
        const pct =
          c.maxUses && c.maxUses > 0
            ? Math.min(100, Math.round((c.usesCount / c.maxUses) * 100))
            : null;
        return (
          <div className="w-36 space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-mono font-medium">{c.usesCount}</span>
              <span className="text-muted-foreground">
                {c.maxUses ? `/ ${c.maxUses}` : 'Unlimited'}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${pct ?? (c.usesCount > 0 ? 35 : 0)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      id: 'validity',
      header: 'Validity',
      cell: ({ row }) => {
        const c = row.original;
        const isExpired =
          c.expiresAt !== null &&
          c.expiresAt !== undefined &&
          new Date(c.expiresAt).getTime() < now;
        const isExhausted =
          c.maxUses !== null &&
          c.maxUses !== undefined &&
          c.usesCount >= c.maxUses;

        return (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              {isExpired ? (
                <Badge variant="destructive">Expired</Badge>
              ) : isExhausted ? (
                <Badge variant="secondary">Maxed Out</Badge>
              ) : c.isActive ? (
                <Badge variant="default">Active</Badge>
              ) : (
                <Badge variant="outline">Paused</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {c.expiresAt ? `Ends ${formatDate(c.expiresAt)}` : 'No expiry'}
            </p>
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) =>
        canWrite ? (
          <div className="flex items-center justify-end gap-2">
            <Switch
              checked={row.original.isActive}
              disabled={isPending}
              onCheckedChange={(next) => handleToggleActive(row.original, next)}
              aria-label={`Toggle ${row.original.code}`}
            />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => openEdit(row.original)}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Coupons & Promotions"
        description="Create percentage or fixed-amount discount codes scoped to your store."
        actions={
          canWrite ? (
            <Button onClick={openCreate}>
              <Plus className="size-4" />
              New Coupon
            </Button>
          ) : null
        }
      />

      <DataTable
        columns={columns}
        data={coupons}
        emptyTitle="No coupons yet"
        emptyDescription="Create a discount code to reward customers and boost conversion."
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {form.id ? `Edit ${form.code}` : 'Create Coupon'}
            </DialogTitle>
            <DialogDescription>
              Discount codes apply only to your store&apos;s items at checkout.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="coupon-code">Code *</Label>
              <Input
                id="coupon-code"
                value={form.code}
                onChange={(e) =>
                  setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))
                }
                placeholder="WELCOME15"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, type: v as 'percentage' | 'fixed' }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="fixed">Fixed Amount ($)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="coupon-value">Value *</Label>
                <Input
                  id="coupon-value"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.value}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, value: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="coupon-min">Min Subtotal ($)</Label>
                <Input
                  id="coupon-min"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.minSubtotal}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, minSubtotal: e.target.value }))
                  }
                  placeholder="Optional"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="coupon-max">Max Uses</Label>
                <Input
                  id="coupon-max"
                  type="number"
                  min="1"
                  value={form.maxUses}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, maxUses: e.target.value }))
                  }
                  placeholder="Unlimited"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="coupon-starts">Starts At</Label>
                <Input
                  id="coupon-starts"
                  type="date"
                  value={form.startsAt}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, startsAt: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="coupon-expires">Expires At</Label>
                <Input
                  id="coupon-expires"
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, expiresAt: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <Label htmlFor="coupon-active">Active immediately</Label>
              <Switch
                id="coupon-active"
                checked={form.isActive}
                onCheckedChange={(checked) =>
                  setForm((f) => ({ ...f, isActive: checked }))
                }
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {form.id ? 'Save Changes' : 'Create Coupon'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete coupon?"
        description={`Coupon "${deleteTarget?.code ?? ''}" will be permanently removed.`}
        confirmLabel="Delete"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
