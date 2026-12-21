'use client';

import { useCallback, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  ExternalLink,
  Package,
  PauseCircle,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import {
  createVendorManuallyAction,
  deleteVendorAction,
  updateVendorStatusAction,
} from '@/features/admin/vendors.actions';
import { AdminPaginationFooter } from '@/features/admin/components/admin-pagination-footer';
import { ModerationReasonDialog } from '@/features/admin/components/moderation-reason-dialog';
import {
  canDeleteVendors,
  canManageVendors,
  canViewAuditLog,
} from '@/features/admin/permissions';
import type {
  AdminVendor,
  AdminVendorStatus,
  AssignableVendorStatus,
  PaginationMeta,
} from '@/features/admin/types';
import type { PlatformRole } from '@/shared/auth/session';
import { formatDate } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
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
import { StatusBadge } from '@/shared/ui/status-badge';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { Textarea } from '@/shared/ui/textarea';

interface AdminVendorsViewProps {
  readonly vendors: readonly AdminVendor[];
  readonly meta: PaginationMeta;
  readonly role: PlatformRole;
  readonly rootDomain?: string;
  readonly initialSearch?: string;
  readonly initialStatus?: 'all' | AdminVendorStatus;
}

type StatusTab = 'all' | AdminVendorStatus;

const SAFE_SLUG_RE = /^[a-z0-9-]+$/;

const VENDOR_SUSPEND_PRESETS = [
  'Counterfeit or policy violation',
  'Repeated unfulfilled or delayed orders',
  'Fraudulent store activity',
  'Incomplete seller verification',
] as const;

function buildStorefrontUrl(slug: string, rootDomain?: string): string {
  if (!SAFE_SLUG_RE.test(slug)) return '#';
  if (rootDomain && rootDomain !== 'localhost') {
    return `https://${slug}.${rootDomain}`;
  }
  return `http://${slug}.localhost:3001`;
}

function isStatusTab(v: string): v is StatusTab {
  return (
    v === 'all' ||
    v === 'pending' ||
    v === 'active' ||
    v === 'suspended' ||
    v === 'deleted'
  );
}

export function AdminVendorsView({
  vendors,
  meta,
  role,
  rootDomain,
  initialSearch = '',
  initialStatus = 'all',
}: AdminVendorsViewProps) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const [prevInitialSearch, setPrevInitialSearch] = useState(initialSearch);
  if (prevInitialSearch !== initialSearch) {
    setPrevInitialSearch(initialSearch);
    setSearch(initialSearch);
  }
  const [isPending, startTransition] = useTransition();

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [autoApprove, setAutoApprove] = useState(true);

  const [suspendTarget, setSuspendTarget] = useState<AdminVendor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminVendor | null>(null);

  const canManage = canManageVendors(role);
  const canDelete = canDeleteVendors(role);
  const showAuditLog = canViewAuditLog(role);

  const navigateWithQuery = useCallback(
    (nextPage: number, nextSearch: string, nextStatus: StatusTab) => {
      const params = new URLSearchParams();
      if (nextPage > 1) params.set('page', String(nextPage));
      if (nextSearch.trim()) params.set('q', nextSearch.trim());
      if (nextStatus !== 'all') params.set('status', nextStatus);
      const qs = params.toString();
      router.push(qs ? `/admin/vendors?${qs}` : '/admin/vendors');
    },
    [router]
  );

  const handleSearchSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    navigateWithQuery(1, search, initialStatus);
  };

  const handleStatusChange = useCallback(
    async (
      vendorId: string,
      status: AssignableVendorStatus,
      reason?: string
    ): Promise<boolean> => {
      const res = await updateVendorStatusAction(vendorId, status, reason);
      if (!res.ok) {
        toast.error(res.error);
        return false;
      }
      toast.success(`Vendor status updated to ${status}`);
      setSuspendTarget(null);
      startTransition(() => {
        router.refresh();
      });
      return true;
    },
    [router]
  );

  const handleSuspendConfirm = async (reason: string): Promise<boolean> => {
    if (!suspendTarget) return false;
    return handleStatusChange(suspendTarget.id, 'suspended', reason);
  };

  const handleDelete = (): void => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    startTransition(async () => {
      const res = await deleteVendorAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Vendor deleted');
      setDeleteTarget(null);
      router.refresh();
    });
  };

  const handleCreate = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) {
      toast.error('Store name and slug are required');
      return;
    }
    startTransition(async () => {
      const res = await createVendorManuallyAction({
        name,
        slug,
        description,
        autoApprove,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Vendor created');
      setCreateOpen(false);
      setName('');
      setSlug('');
      setSlugTouched(false);
      setDescription('');
      setAutoApprove(true);
      router.refresh();
    });
  };

  const columns = useMemo<ColumnDef<AdminVendor>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Store',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-foreground">{row.original.name}</div>
            <div className="font-mono text-xs text-muted-foreground">
              {row.original.slug}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const v = row.original;
          return (
            <div className="space-y-1">
              <StatusBadge status={v.status} />
              {v.status === 'suspended' && v.suspensionReason ? (
                <p
                  className="max-w-48 truncate text-xs text-destructive"
                  title={v.suspensionReason}
                >
                  {v.suspensionReason}
                </p>
              ) : null}
            </div>
          );
        },
      },
      {
        id: 'metrics',
        header: 'Catalog / Orders',
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground tabular-nums">
            {row.original._count?.products ?? 0} products ·{' '}
            {row.original._count?.orders ?? 0} orders
            {(row.original.inFlightOrdersCount ?? 0) > 0 ? (
              <span className="ml-1 font-medium text-amber-600 dark:text-amber-400">
                ({row.original.inFlightOrdersCount} active)
              </span>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const v = row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Button variant="ghost" size="sm" asChild>
                <Link
                  href={`/admin/products?vendorId=${encodeURIComponent(v.id)}`}
                  title="Inspect Vendor Products"
                  aria-label={`Products for ${v.name}`}
                >
                  <Package className="size-3.5" />
                </Link>
              </Button>
              {showAuditLog ? (
                <Button variant="ghost" size="sm" asChild>
                  <Link
                    href={`/admin/audit-log?vendorId=${encodeURIComponent(v.id)}`}
                    title="Inspect Vendor Audit Log"
                    aria-label={`Audit log for ${v.name}`}
                  >
                    <ScrollText className="size-3.5" />
                  </Link>
                </Button>
              ) : null}
              {v.status === 'active' ? (
                <Button variant="ghost" size="sm" asChild>
                  <a
                    href={buildStorefrontUrl(v.slug, rootDomain)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Inspect Storefront"
                    aria-label={`Inspect ${v.name} storefront`}
                  >
                    <ExternalLink className="size-3.5" />
                  </a>
                </Button>
              ) : null}

              {canManage && v.status === 'pending' ? (
                <Button
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleStatusChange(v.id, 'active')}
                >
                  <CheckCircle2 className="mr-1 size-3.5" />
                  Approve
                </Button>
              ) : null}

              {canManage && v.status === 'active' ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setSuspendTarget(v)}
                >
                  <PauseCircle className="mr-1 size-3.5" />
                  Suspend
                </Button>
              ) : null}

              {canManage && v.status === 'suspended' ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => handleStatusChange(v.id, 'active')}
                >
                  <RotateCcw className="mr-1 size-3.5" />
                  Reactivate
                </Button>
              ) : null}

              {canDelete && v.status !== 'active' && v.status !== 'deleted' ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={isPending}
                  onClick={() => setDeleteTarget(v)}
                  aria-label={`Delete ${v.name}`}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [canManage, canDelete, showAuditLog, handleStatusChange, isPending, rootDomain]
  );

  const suspendWarning =
    suspendTarget && (suspendTarget.inFlightOrdersCount ?? 0) > 0
      ? `This store currently has ${suspendTarget.inFlightOrdersCount} active unfulfilled order(s). Suspending will block the merchant portal and hide all products from buyers while leaving those orders open.`
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendors"
        description="Review applications, manage storefront statuses, and inspect live vendor storefronts."
        actions={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 size-4" />
              Create Vendor
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={initialStatus}
          onValueChange={(v) => {
            if (isStatusTab(v)) navigateWithQuery(1, search, v);
          }}
        >
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="suspended">Suspended</TabsTrigger>
            <TabsTrigger value="deleted">Deleted</TabsTrigger>
          </TabsList>
        </Tabs>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vendor name or slug..."
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </div>

      <DataTable
        columns={columns}
        data={vendors}
        emptyTitle="No vendors found"
        emptyDescription="Try adjusting your status tab or search query."
      />

      <AdminPaginationFooter
        meta={meta}
        entityLabel="vendors"
        onPageChange={(nextPage) =>
          navigateWithQuery(nextPage, search, initialStatus)
        }
      />

      {/* Create Vendor Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) {
            setName('');
            setSlug('');
            setSlugTouched(false);
            setDescription('');
            setAutoApprove(true);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Vendor Manually</DialogTitle>
            <DialogDescription>
              Provision a new vendor storefront. Approving automatically creates
              its default MAIN warehouse.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="vendor-name">Store Name</Label>
              <Input
                id="vendor-name"
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!slugTouched) {
                    setSlug(
                      val
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '')
                    );
                  }
                }}
                placeholder="Acme Goods"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vendor-slug">Subdomain Slug</Label>
              <Input
                id="vendor-slug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase());
                }}
                placeholder="acme-goods"
                pattern="^[a-z0-9-]+$"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vendor-desc">Description</Label>
              <Textarea
                id="vendor-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional store summary"
                rows={3}
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="vendor-auto-approve"
                checked={autoApprove}
                onCheckedChange={(c) => setAutoApprove(c === true)}
              />
              <Label htmlFor="vendor-auto-approve" className="text-sm font-normal">
                Approve & activate immediately
              </Label>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Create Vendor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ModerationReasonDialog
        open={suspendTarget !== null}
        onOpenChange={(open) => {
          if (!open) setSuspendTarget(null);
        }}
        title="Suspend Vendor"
        description={`Suspending "${suspendTarget?.name ?? ''}" immediately hides its storefront and products from buyers and blocks merchant portal access.`}
        confirmLabel="Suspend Store"
        required
        presets={VENDOR_SUSPEND_PRESETS}
        warningBanner={suspendWarning}
        isPending={isPending}
        onConfirm={handleSuspendConfirm}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Vendor"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? ''}"? This disables the storefront and archives its catalog.`}
        confirmLabel="Delete Vendor"
        variant="destructive"
        onConfirm={handleDelete}
        isPending={isPending}
      />
    </div>
  );
}
