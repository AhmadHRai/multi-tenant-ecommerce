'use client';

import { useCallback, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  Flag,
  Lock,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { updateAdminReviewStatusAction } from '@/features/admin/reviews.actions';
import { AdminPaginationFooter } from '@/features/admin/components/admin-pagination-footer';
import { ModerationReasonDialog } from '@/features/admin/components/moderation-reason-dialog';
import type {
  AdminReview,
  AdminReviewStatus,
  PaginationMeta,
} from '@/features/admin/types';
import { formatDate } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { DataTable } from '@/shared/ui/data-table';
import { Input } from '@/shared/ui/input';
import { PageHeader } from '@/shared/ui/page-header';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';

interface AdminReviewsViewProps {
  readonly reviews: readonly AdminReview[];
  readonly meta: PaginationMeta;
  readonly initialSearch: string;
  readonly initialStatus: 'all' | AdminReviewStatus;
  readonly initialVendorId?: string;
}

type ReviewTab = 'all' | AdminReviewStatus;

const REVIEW_REMOVE_PRESETS = [
  'Spam or promotional links',
  'Abusive or hateful language',
  'Fake or incentivized review',
  'Contains personal information',
] as const;

function isReviewTab(v: string): v is ReviewTab {
  return (
    v === 'all' ||
    v === 'published' ||
    v === 'flagged' ||
    v === 'removed'
  );
}

export function AdminReviewsView({
  reviews,
  meta,
  initialSearch,
  initialStatus,
  initialVendorId,
}: AdminReviewsViewProps) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const [prevInitialSearch, setPrevInitialSearch] = useState(initialSearch);
  if (prevInitialSearch !== initialSearch) {
    setPrevInitialSearch(initialSearch);
    setSearch(initialSearch);
  }
  const [removeTarget, setRemoveTarget] = useState<AdminReview | null>(null);
  const [isPending, startTransition] = useTransition();

  const navigateWithQuery = useCallback(
    (
      nextPage: number,
      nextSearch: string,
      nextStatus: ReviewTab,
      nextVendorId: string | undefined = initialVendorId
    ) => {
      const params = new URLSearchParams();
      if (nextPage > 1) params.set('page', String(nextPage));
      if (nextSearch.trim()) params.set('q', nextSearch.trim());
      if (nextStatus !== 'all') params.set('status', nextStatus);
      if (nextVendorId) params.set('vendorId', nextVendorId);
      const qs = params.toString();
      router.push(qs ? `/admin/reviews?${qs}` : '/admin/reviews');
    },
    [initialVendorId, router]
  );

  const handleSearchSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    navigateWithQuery(1, search, initialStatus);
  };

  const handleStatusUpdate = useCallback(
    async (
      id: string,
      nextStatus: AdminReviewStatus,
      reason?: string
    ): Promise<boolean> => {
      const res = await updateAdminReviewStatusAction(id, nextStatus, reason);
      if (!res.ok) {
        toast.error(res.error);
        return false;
      }
      const label =
        nextStatus === 'published'
          ? 'Review published'
          : nextStatus === 'flagged'
            ? 'Review flagged'
            : 'Review removed and locked from vendor override';
      toast.success(label);
      setRemoveTarget(null);
      startTransition(() => {
        router.refresh();
      });
      return true;
    },
    [router]
  );

  const handleRemoveConfirm = async (reason: string): Promise<boolean> => {
    if (!removeTarget) return false;
    return handleStatusUpdate(removeTarget.id, 'removed', reason);
  };

  const columns = useMemo<ColumnDef<AdminReview>[]>(
    () => [
      {
        id: 'product',
        header: 'Product / Store',
        cell: ({ row }) => {
          const prod = row.original.product;
          return (
            <div>
              {prod ? (
                <Link
                  href={`/admin/products?q=${encodeURIComponent(prod.title)}`}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {prod.title}
                </Link>
              ) : (
                <div className="font-medium text-foreground">
                  Unknown Product
                </div>
              )}
              <div className="text-xs text-muted-foreground">
                {prod?.vendor ? (
                  <Link
                    href={`/admin/vendors?q=${encodeURIComponent(prod.vendor.name)}`}
                    className="hover:text-primary hover:underline"
                  >
                    {prod.vendor.name}
                  </Link>
                ) : (
                  '—'
                )}
              </div>
            </div>
          );
        },
      },
      {
        id: 'author',
        header: 'Reviewer',
        cell: ({ row }) => {
          const reviewer = row.original.user;
          return (
            <div className="text-sm">
              {reviewer?.email ? (
                <Link
                  href={`/admin/users?search=${encodeURIComponent(reviewer.email)}`}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {reviewer.name ?? 'Buyer'}
                </Link>
              ) : (
                <div>{reviewer?.name ?? 'Buyer'}</div>
              )}
              <div className="text-xs text-muted-foreground">
                {reviewer?.email ?? ''}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'rating',
        header: 'Rating',
        cell: ({ row }) => (
          <div className="flex items-center gap-1 font-medium tabular-nums">
            <Star className="size-3.5 fill-primary text-primary" />
            {row.original.rating}/5
          </div>
        ),
      },
      {
        id: 'review',
        header: 'Review',
        cell: ({ row }) => {
          const title = row.original.title?.trim();
          const body = (row.original.body ?? row.original.comment)?.trim();
          return (
            <div className="max-w-xs space-y-0.5">
              {title ? (
                <p className="truncate text-sm font-medium text-foreground">
                  {title}
                </p>
              ) : null}
              <p className="truncate text-xs text-muted-foreground">
                {body || (title ? '' : '—')}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={r.status} />
                {r.moderatedByPlatform ? (
                  <Badge
                    variant="outline"
                    className="gap-1 text-[10px] text-muted-foreground"
                    title="Locked by platform moderation so vendors cannot override"
                  >
                    <Lock className="size-2.5" />
                    Platform Locked
                  </Badge>
                ) : null}
              </div>
              {r.moderationReason ? (
                <p
                  className="max-w-44 truncate text-xs text-muted-foreground"
                  title={r.moderationReason}
                >
                  {r.moderationReason}
                </p>
              ) : null}
            </div>
          );
        },
      },
      {
        accessorKey: 'createdAt',
        header: 'Date',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right">Action</div>,
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              {r.status !== 'published' ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => handleStatusUpdate(r.id, 'published')}
                >
                  <CheckCircle2 className="mr-1 size-3.5" />
                  Publish
                </Button>
              ) : null}
              {r.status !== 'flagged' ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => handleStatusUpdate(r.id, 'flagged')}
                >
                  <Flag className="mr-1 size-3.5" />
                  Flag
                </Button>
              ) : null}
              {r.status !== 'removed' ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={isPending}
                  onClick={() => setRemoveTarget(r)}
                  aria-label="Remove review"
                >
                  <Trash2 className="mr-1 size-3.5" />
                  Remove
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [handleStatusUpdate, isPending]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews Moderation"
        description="Inspect, flag, or permanently remove buyer reviews. Platform removals cannot be overridden by vendors."
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={initialStatus}
          onValueChange={(v) => {
            if (isReviewTab(v)) navigateWithQuery(1, search, v);
          }}
        >
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="published">Published</TabsTrigger>
            <TabsTrigger value="flagged">Flagged</TabsTrigger>
            <TabsTrigger value="removed">Removed</TabsTrigger>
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

          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2"
          >
            <div className="relative w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search review, product, email..."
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
        data={reviews}
        emptyTitle="No reviews found"
        emptyDescription="There are no reviews matching the current filters."
      />

      <AdminPaginationFooter
        meta={meta}
        entityLabel="reviews"
        onPageChange={(nextPage) =>
          navigateWithQuery(nextPage, search, initialStatus)
        }
      />

      <ModerationReasonDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove Review"
        description="Removing this review hides it from all storefronts, recalculates product rating aggregates, and locks it so neither the vendor nor the buyer can restore it."
        confirmLabel="Remove Review"
        presets={REVIEW_REMOVE_PRESETS}
        isPending={isPending}
        onConfirm={handleRemoveConfirm}
      />
    </div>
  );
}
