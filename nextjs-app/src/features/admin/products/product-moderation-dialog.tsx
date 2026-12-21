'use client';

import type { ReactElement } from 'react';
import { Ban, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react';

import { ModerationReasonDialog } from '@/features/admin/components/moderation-reason-dialog';
import type { AdminProduct } from '@/features/admin/types';
import {
  formatCurrency,
  formatDate,
  toDecimalNumber,
} from '@/shared/lib/format';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/ui/sheet';
import { StatusBadge } from '@/shared/ui/status-badge';

const PRODUCT_SUSPEND_PRESETS = [
  'Counterfeit or IP violation',
  'Prohibited or restricted item',
  'Misleading title or description',
  'Low-quality or inappropriate media',
] as const;

export interface ProductInspectionSheetProps {
  readonly product: AdminProduct | null;
  readonly onClose: () => void;
  readonly canModerate: boolean;
  readonly canDelete: boolean;
  readonly isPending: boolean;
  readonly onSuspend: (product: AdminProduct) => void;
  readonly onRestore: (product: AdminProduct) => void;
  readonly onDelete: (product: AdminProduct) => void;
}

export function ProductInspectionSheet({
  product,
  onClose,
  canModerate,
  canDelete,
  isPending,
  onSuspend,
  onRestore,
  onDelete,
}: ProductInspectionSheetProps): ReactElement {
  return (
    <Sheet
      open={product !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="w-full overflow-y-auto px-6 pb-6 sm:max-w-xl">
        {product ? (
          <>
            <SheetHeader className="px-0">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={product.status} />
                {product.vendor.status !== 'active' ? (
                  <StatusBadge status={product.vendor.status} />
                ) : null}
                <span className="text-xs text-muted-foreground">
                  {product.category.name}
                </span>
              </div>
              <SheetTitle>{product.title}</SheetTitle>
              <SheetDescription>
                Store: {product.vendor.name} ({product.vendor.slug})
              </SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-6">
              {product.status === 'suspended' ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-destructive">
                    <ShieldAlert className="size-4" />
                    Suspended by Platform Moderation
                  </div>
                  <p className="mt-1 text-foreground">
                    {product.moderationReason ?? 'No reason recorded.'}
                  </p>
                  {product.moderatedBy || product.moderatedAt ? (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {product.moderatedBy
                        ? `By ${product.moderatedBy.name} (${product.moderatedBy.email})`
                        : ''}
                      {product.moderatedAt
                        ? ` · ${formatDate(product.moderatedAt)}`
                        : ''}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {product.images.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Media ({product.images.length})
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    {product.images.map((img) => {
                      const url = resolveMediaUrl(img.url);
                      if (!url) return null;
                      return (
                        <div
                          key={img.id}
                          className="aspect-square overflow-hidden rounded-lg border border-border bg-muted"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={product.title}
                            className="size-full object-cover"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Description
                </h4>
                <p className="whitespace-pre-wrap text-sm text-foreground">
                  {product.description}
                </p>
              </div>

              {product.specifications ? (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Specifications
                  </h4>
                  <p className="whitespace-pre-wrap rounded-md border border-border bg-muted/40 p-3 text-xs text-foreground">
                    {product.specifications}
                  </p>
                </div>
              ) : null}

              <div className="space-y-2">
                <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Variants ({product.variants.length})
                </h4>
                <div className="divide-y divide-border rounded-lg border border-border">
                  {product.variants.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-mono font-medium text-foreground">
                          {v.sku}
                        </div>
                        {v.attributes &&
                        Object.keys(v.attributes).length > 0 ? (
                          <div className="text-muted-foreground">
                            {Object.entries(v.attributes)
                              .map(([k, val]) => `${k}: ${String(val)}`)
                              .join(' · ')}
                          </div>
                        ) : null}
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold text-foreground">
                          {formatCurrency(toDecimalNumber(v.price))}
                        </div>
                        <div className="text-muted-foreground">
                          Stock: {v.stock}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {canModerate ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  {product.vendor.status !== 'deleted' ? (
                    product.status !== 'suspended' ? (
                      <Button
                        variant="destructive"
                        disabled={isPending}
                        onClick={() => onSuspend(product)}
                      >
                        <Ban className="mr-1.5 size-4" />
                        Suspend Product
                      </Button>
                    ) : (
                      <Button
                        disabled={isPending}
                        onClick={() => onRestore(product)}
                      >
                        <RotateCcw className="mr-1.5 size-4" />
                        Restore to Published
                      </Button>
                    )
                  ) : null}

                  {canDelete && product.status !== 'published' ? (
                    <Button
                      variant="outline"
                      className="text-destructive hover:text-destructive"
                      disabled={isPending}
                      onClick={() => onDelete(product)}
                    >
                      <Trash2 className="mr-1.5 size-4" />
                      Delete Permanently
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

export interface ProductModerationDialogsProps {
  readonly suspendTarget: AdminProduct | null;
  readonly onCloseSuspend: () => void;
  readonly onConfirmSuspend: (reason: string) => Promise<boolean>;
  readonly restoreTarget: AdminProduct | null;
  readonly onCloseRestore: () => void;
  readonly onConfirmRestore: () => void;
  readonly deleteTarget: AdminProduct | null;
  readonly onCloseDelete: () => void;
  readonly onConfirmDelete: () => void;
  readonly isPending: boolean;
}

export function ProductModerationDialogs({
  suspendTarget,
  onCloseSuspend,
  onConfirmSuspend,
  restoreTarget,
  onCloseRestore,
  onConfirmRestore,
  deleteTarget,
  onCloseDelete,
  onConfirmDelete,
  isPending,
}: ProductModerationDialogsProps): ReactElement {
  return (
    <>
      <ModerationReasonDialog
        open={suspendTarget !== null}
        onOpenChange={(open) => {
          if (!open) onCloseSuspend();
        }}
        title="Suspend Product"
        description={`Suspending "${suspendTarget?.title ?? ''}" immediately removes it from public search and storefronts. The vendor cannot republish or edit it until restored by platform staff.`}
        confirmLabel="Suspend Product"
        required
        presets={PRODUCT_SUSPEND_PRESETS}
        isPending={isPending}
        onConfirm={onConfirmSuspend}
      />

      <ConfirmDialog
        open={restoreTarget !== null}
        onOpenChange={(open) => {
          if (!open) onCloseRestore();
        }}
        title="Restore Product"
        description={`Restore "${restoreTarget?.title ?? ''}" to published status? If the store is active, it will become publicly visible again.`}
        confirmLabel="Restore & Publish"
        isPending={isPending}
        onConfirm={onConfirmRestore}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) onCloseDelete();
        }}
        title="Delete Product Permanently"
        description={`Permanently delete "${deleteTarget?.title ?? ''}"? Products with order or inventory ledger history cannot be permanently deleted.`}
        confirmLabel="Delete Product"
        variant="destructive"
        isPending={isPending}
        onConfirm={onConfirmDelete}
      />
    </>
  );
}
