'use client';

import {
  useCallback,
  useMemo,
  useState,
  useTransition,
  type ReactElement,
} from 'react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { toast } from 'sonner';

import { AdminPaginationFooter } from '@/features/admin/components/admin-pagination-footer';
import {
  canDeleteProducts,
  canModerateProducts,
} from '@/features/admin/permissions';
import {
  deleteAdminProductAction,
  updateAdminProductStatusAction,
} from '@/features/admin/products.actions';
import { createAdminProductColumns } from '@/features/admin/products/admin-product-columns';
import {
  ProductInspectionSheet,
  ProductModerationDialogs,
} from '@/features/admin/products/product-moderation-dialog';
import type {
  AdminProduct,
  AdminProductStatus,
  PaginationMeta,
} from '@/features/admin/types';
import type { PlatformRole } from '@/shared/auth/session';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { DataTable } from '@/shared/ui/data-table';
import { Input } from '@/shared/ui/input';
import { PageHeader } from '@/shared/ui/page-header';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';

interface AdminProductsViewProps {
  readonly products: readonly AdminProduct[];
  readonly meta: PaginationMeta;
  readonly role: PlatformRole;
  readonly initialSearch: string;
  readonly initialStatus: 'all' | AdminProductStatus;
  readonly initialVendorId?: string;
  readonly initialCategoryId?: string;
}

type StatusTab = 'all' | AdminProductStatus;

function isStatusTab(v: string): v is StatusTab {
  return (
    v === 'all' ||
    v === 'published' ||
    v === 'suspended' ||
    v === 'draft' ||
    v === 'archived'
  );
}

export function AdminProductsView({
  products,
  meta,
  role,
  initialSearch,
  initialStatus,
  initialVendorId,
  initialCategoryId,
}: AdminProductsViewProps): ReactElement {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const [prevInitialSearch, setPrevInitialSearch] = useState(initialSearch);
  if (prevInitialSearch !== initialSearch) {
    setPrevInitialSearch(initialSearch);
    setSearch(initialSearch);
  }
  const [isPending, startTransition] = useTransition();

  const [inspectProduct, setInspectProduct] = useState<AdminProduct | null>(
    null
  );
  const [suspendTarget, setSuspendTarget] = useState<AdminProduct | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<AdminProduct | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null);

  const canModerate = canModerateProducts(role);
  const canDelete = canDeleteProducts(role);

  const navigateWithQuery = useCallback(
    (
      nextPage: number,
      nextSearch: string,
      nextStatus: StatusTab,
      nextVendorId: string | undefined = initialVendorId,
      nextCategoryId: string | undefined = initialCategoryId
    ) => {
      const params = new URLSearchParams();
      if (nextPage > 1) params.set('page', String(nextPage));
      if (nextSearch.trim()) params.set('q', nextSearch.trim());
      if (nextStatus !== 'all') params.set('status', nextStatus);
      if (nextVendorId) params.set('vendorId', nextVendorId);
      if (nextCategoryId) params.set('categoryId', nextCategoryId);
      const qs = params.toString();
      router.push(qs ? `/admin/products?${qs}` : '/admin/products');
    },
    [initialCategoryId, initialVendorId, router]
  );

  const handleSearchSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    navigateWithQuery(1, search, initialStatus);
  };

  const handleSuspendConfirm = async (reason: string): Promise<boolean> => {
    if (!suspendTarget) return false;
    const id = suspendTarget.id;
    const res = await updateAdminProductStatusAction(id, 'suspended', reason);
    if (!res.ok) {
      toast.error(res.error);
      return false;
    }
    toast.success('Product suspended and removed from public storefronts');
    setSuspendTarget(null);
    if (inspectProduct?.id === id) setInspectProduct(null);
    startTransition(() => {
      router.refresh();
    });
    return true;
  };

  const handleRestoreConfirm = (): void => {
    if (!restoreTarget) return;
    const id = restoreTarget.id;
    startTransition(async () => {
      const res = await updateAdminProductStatusAction(id, 'published');
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Product restored and published');
      setRestoreTarget(null);
      if (inspectProduct?.id === id) setInspectProduct(null);
      router.refresh();
    });
  };

  const handleDeleteConfirm = (): void => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    startTransition(async () => {
      const res = await deleteAdminProductAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Product permanently deleted');
      setDeleteTarget(null);
      if (inspectProduct?.id === id) setInspectProduct(null);
      router.refresh();
    });
  };

  const columns = useMemo(
    () =>
      createAdminProductColumns({
        canModerate,
        canDelete,
        isPending,
        onInspect: setInspectProduct,
        onSuspend: setSuspendTarget,
        onRestore: setRestoreTarget,
        onDelete: setDeleteTarget,
      }),
    [canDelete, canModerate, isPending]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products Moderation"
        description="Inspect listings across all vendors, suspend policy-violating products, and enforce catalog quality."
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
            <TabsTrigger value="published">Published</TabsTrigger>
            <TabsTrigger value="suspended">Suspended</TabsTrigger>
            <TabsTrigger value="draft">Draft</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          {initialVendorId ? (
            <Badge variant="secondary" className="gap-1.5 py-1">
              <span>Vendor filter active</span>
              <button
                type="button"
                onClick={() =>
                  navigateWithQuery(1, search, initialStatus, undefined)
                }
                aria-label="Clear vendor filter"
              >
                <X className="size-3" />
              </button>
            </Badge>
          ) : null}
          {initialCategoryId ? (
            <Badge variant="secondary" className="gap-1.5 py-1">
              <span>Category filter active</span>
              <button
                type="button"
                onClick={() =>
                  navigateWithQuery(
                    1,
                    search,
                    initialStatus,
                    initialVendorId,
                    undefined
                  )
                }
                aria-label="Clear category filter"
              >
                <X className="size-3" />
              </button>
            </Badge>
          ) : null}

          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2"
          >
            <div className="relative w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, SKU, store..."
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={products}
        emptyTitle="No products found"
        emptyDescription="No marketplace products match the current filters."
      />

      <AdminPaginationFooter
        meta={meta}
        entityLabel="products"
        onPageChange={(nextPage) =>
          navigateWithQuery(nextPage, search, initialStatus)
        }
      />

      <ProductInspectionSheet
        product={inspectProduct}
        onClose={() => setInspectProduct(null)}
        canModerate={canModerate}
        canDelete={canDelete}
        isPending={isPending}
        onSuspend={setSuspendTarget}
        onRestore={setRestoreTarget}
        onDelete={setDeleteTarget}
      />

      <ProductModerationDialogs
        suspendTarget={suspendTarget}
        onCloseSuspend={() => setSuspendTarget(null)}
        onConfirmSuspend={handleSuspendConfirm}
        restoreTarget={restoreTarget}
        onCloseRestore={() => setRestoreTarget(null)}
        onConfirmRestore={handleRestoreConfirm}
        deleteTarget={deleteTarget}
        onCloseDelete={() => setDeleteTarget(null)}
        onConfirmDelete={handleDeleteConfirm}
        isPending={isPending}
      />
    </div>
  );
}
