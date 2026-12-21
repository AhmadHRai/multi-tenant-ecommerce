'use client';

import { useCallback, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Archive,
  Boxes,
  CheckCircle2,
  ExternalLink,
  Package,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { parseAsString, useQueryState } from 'nuqs';
import { toast } from 'sonner';

import type { CategoryNode, VendorProduct } from '@/features/erp/catalog/types';
import {
  bulkUpdateProductStatusAction,
  deleteProductAction,
} from '@/features/erp/catalog/actions';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { DataTable } from '@/shared/ui/data-table';
import { Input } from '@/shared/ui/input';
import { PageHeader } from '@/shared/ui/page-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { formatCurrency, formatDate, toDecimalNumber } from '@/shared/lib/format';
import { resolveMediaUrl } from '@/shared/lib/media';

interface ProductsViewProps {
  readonly vendorId: string;
  readonly vendorSlug: string;
  readonly products: readonly VendorProduct[];
  readonly categories: readonly CategoryNode[];
  readonly canWrite: boolean;
}

function flattenCategories(
  nodes: readonly CategoryNode[],
  prefix = ''
): readonly { readonly id: string; readonly label: string }[] {
  const result: { id: string; label: string }[] = [];
  for (const node of nodes) {
    const label = prefix ? `${prefix} / ${node.name}` : node.name;
    result.push({ id: node.id, label });
    if (node.children && node.children.length > 0) {
      result.push(...flattenCategories(node.children, label));
    }
  }
  return result;
}

function collectDescendantIds(
  nodes: readonly CategoryNode[],
  targetId: string
): Set<string> {
  const result = new Set<string>([targetId]);
  const walk = (list: readonly CategoryNode[], collecting: boolean): void => {
    for (const node of list) {
      const match = collecting || node.id === targetId;
      if (match) result.add(node.id);
      if (node.children && node.children.length > 0) {
        walk(node.children, match);
      }
    }
  };
  walk(nodes, false);
  return result;
}

export function ProductsView({
  vendorId,
  vendorSlug,
  products,
  categories,
  canWrite,
}: ProductsViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [statusTab, setStatusTab] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useQueryState('q', parseAsString.withDefault(''));
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [archiveTarget, setArchiveTarget] = useState<VendorProduct | null>(null);

  const flatCategories = useMemo(
    () => flattenCategories(categories),
    [categories]
  );

  const counts = useMemo(() => {
    let draft = 0;
    let published = 0;
    let archived = 0;
    let suspended = 0;
    for (const p of products) {
      if (p.status === 'draft') draft += 1;
      else if (p.status === 'published') published += 1;
      else if (p.status === 'archived') archived += 1;
      else if (p.status === 'suspended') suspended += 1;
    }
    return { all: products.length, draft, published, archived, suspended };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const allowedCategoryIds =
      categoryFilter !== 'all'
        ? collectDescendantIds(categories, categoryFilter)
        : null;
    return products.filter((p) => {
      if (statusTab !== 'all' && p.status !== statusTab) return false;
      if (allowedCategoryIds && !allowedCategoryIds.has(p.categoryId)) {
        return false;
      }
      if (q) {
        const matchTitle = p.title.toLowerCase().includes(q);
        const matchSku = p.variants.some((v) =>
          v.sku.toLowerCase().includes(q)
        );
        if (!matchTitle && !matchSku) return false;
      }
      return true;
    });
  }, [products, statusTab, categoryFilter, categories, search]);

  const toggleOne = useCallback((id: string, checked: boolean): void => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((item) => item !== id)
    );
  }, []);

  const toggleAllVisible = useCallback(
    (checked: boolean): void => {
      if (checked) {
        setSelectedIds(
          filtered.filter((p) => p.status !== 'suspended').map((p) => p.id)
        );
      } else {
        setSelectedIds([]);
      }
    },
    [filtered]
  );

  const handleBulkStatus = (status: 'published' | 'archived'): void => {
    if (selectedIds.length === 0) return;
    startTransition(async () => {
      const result = await bulkUpdateProductStatusAction({
        vendorId,
        productIds: selectedIds,
        status,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `${result.data.updated} product(s) marked as ${status}.`
      );
      setSelectedIds([]);
      router.refresh();
    });
  };

  const handleArchiveSingle = (): void => {
    if (!archiveTarget) return;
    const target = archiveTarget;
    startTransition(async () => {
      const result = await deleteProductAction({
        vendorId,
        productId: target.id,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`"${target.title}" archived.`);
      setArchiveTarget(null);
      router.refresh();
    });
  };

  const selectableVisible = useMemo(
    () => filtered.filter((p) => p.status !== 'suspended'),
    [filtered]
  );
  const allVisibleSelected =
    selectableVisible.length > 0 &&
    selectableVisible.every((p) => selectedIds.includes(p.id));

  const columns = useMemo<ColumnDef<VendorProduct>[]>(
    () => [
      ...(canWrite
        ? [
            {
              id: 'select',
              header: () => (
                <Checkbox
                  checked={allVisibleSelected}
                  disabled={selectableVisible.length === 0}
                  onCheckedChange={(v) => toggleAllVisible(v === true)}
                  aria-label="Select all visible products"
                />
              ),
              cell: ({ row }) => (
                <Checkbox
                  checked={selectedIds.includes(row.original.id)}
                  disabled={row.original.status === 'suspended'}
                  onCheckedChange={(v) =>
                    toggleOne(row.original.id, v === true)
                  }
                  aria-label={`Select ${row.original.title}`}
                />
              ),
            } satisfies ColumnDef<VendorProduct>,
          ]
        : []),
      {
        accessorKey: 'title',
        header: 'Product',
        cell: ({ row }) => {
          const product = row.original;
          const thumb = resolveMediaUrl(product.images[0]?.url);
          return (
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumb}
                    alt={product.title}
                    className="size-full object-cover"
                  />
                ) : (
                  <Package className="size-4 text-muted-foreground" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">
                  {product.title}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {product.category?.name ?? 'Uncategorized'} ·{' '}
                  {product.variants.length} variant
                  {product.variants.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="space-y-1">
              <StatusBadge status={p.status} />
              {p.status === 'suspended' && p.moderationReason ? (
                <p
                  className="max-w-44 truncate text-xs text-destructive"
                  title={p.moderationReason}
                >
                  {p.moderationReason}
                </p>
              ) : null}
            </div>
          );
        },
      },
      {
        id: 'price',
        header: 'Price Range',
        cell: ({ row }) => {
          const prices = row.original.variants.map((v) =>
            toDecimalNumber(v.price)
          );
          if (prices.length === 0) {
            return (
              <span className="font-mono text-sm">
                {formatCurrency(row.original.basePrice ?? 0)}
              </span>
            );
          }
          const min = Math.min(...prices);
          const max = Math.max(...prices);
          return (
            <span className="font-mono text-sm">
              {min === max
                ? formatCurrency(min)
                : `${formatCurrency(min)} – ${formatCurrency(max)}`}
            </span>
          );
        },
      },
      {
        id: 'stock',
        header: 'Total Stock',
        cell: ({ row }) => {
          const total = row.original.variants.reduce(
            (sum, v) => sum + (v.stock ?? 0),
            0
          );
          return (
            <span
              className={
                total <= 5
                  ? 'font-mono text-sm font-semibold text-destructive'
                  : 'font-mono text-sm text-foreground'
              }
            >
              {total}
            </span>
          );
        },
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const firstSku = row.original.variants[0]?.sku;
          return (
            <div className="flex items-center justify-end gap-1">
              {firstSku ? (
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                  title="View stock levels"
                >
                  <Link
                    href={`/dashboard/inventory?search=${encodeURIComponent(firstSku)}`}
                  >
                    <Boxes className="size-3.5" />
                    Stock
                  </Link>
                </Button>
              ) : null}
              {row.original.status === 'published' ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  asChild
                  title="Open on live storefront"
                >
                  <Link
                    href={`/${vendorSlug}/product/${row.original.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="size-3.5 text-muted-foreground" />
                  </Link>
                </Button>
              ) : null}
              {canWrite ? (
                <>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href={`/dashboard/products/${row.original.id}/edit`}>
                      <Pencil className="size-3.5" />
                      Edit
                    </Link>
                  </Button>
                  {row.original.status !== 'archived' &&
                  row.original.status !== 'suspended' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setArchiveTarget(row.original)}
                      disabled={isPending}
                    >
                      <Archive className="size-3.5 text-muted-foreground" />
                    </Button>
                  ) : null}
                </>
              ) : null}
            </div>
          );
        },
      },
    ],
    [
      allVisibleSelected,
      canWrite,
      isPending,
      selectableVisible.length,
      selectedIds,
      toggleAllVisible,
      toggleOne,
      vendorSlug,
    ]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catalog & Products"
        description="Manage your store products, pricing tiers, variants, and imagery."
        actions={
          canWrite ? (
            <Button asChild>
              <Link href="/dashboard/products/create">
                <Plus className="size-4" />
                New Product
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={statusTab} onValueChange={setStatusTab}>
          <TabsList>
            <TabsTrigger value="all">All ({counts.all})</TabsTrigger>
            <TabsTrigger value="published">
              Published ({counts.published})
            </TabsTrigger>
            <TabsTrigger value="draft">Draft ({counts.draft})</TabsTrigger>
            <TabsTrigger value="archived">
              Archived ({counts.archived})
            </TabsTrigger>
            {counts.suspended > 0 ? (
              <TabsTrigger value="suspended">
                Suspended ({counts.suspended})
              </TabsTrigger>
            ) : null}
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or SKU..."
              className="pl-9"
            />
          </div>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-52">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {flatCategories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {canWrite && selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5">
          <span className="text-sm font-medium text-foreground">
            {selectedIds.length} product{selectedIds.length === 1 ? '' : 's'}{' '}
            selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() => handleBulkStatus('published')}
            >
              <CheckCircle2 className="size-3.5" />
              Bulk Publish
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() => handleBulkStatus('archived')}
            >
              <Archive className="size-3.5" />
              Bulk Archive
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </Button>
          </div>
        </div>
      ) : null}

      <DataTable
        columns={columns}
        data={filtered}
        emptyTitle="No products found"
        emptyDescription="Create your first product or adjust your filters."
      />

      <ConfirmDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title="Archive product?"
        description={`"${archiveTarget?.title ?? ''}" will be hidden from your storefront and marketplace search.`}
        confirmLabel="Archive"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleArchiveSingle}
      />
    </div>
  );
}
