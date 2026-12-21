'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Flag,
  PackageX,
  ShoppingBag,
  Store,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

import { updateVendorStatusAction } from '@/features/admin/vendors.actions';
import { ModerationReasonDialog } from '@/features/admin/components/moderation-reason-dialog';
import {
  canManageVendors,
  canViewReviews,
  canViewUsers,
} from '@/features/admin/permissions';
import type { AdminOverview, AdminVendor } from '@/features/admin/types';
import type { PlatformRole } from '@/shared/auth/session';
import { formatCurrency, formatDate } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { EmptyState } from '@/shared/ui/empty-state';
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

interface AdminOverviewViewProps {
  readonly overview: AdminOverview | null;
  readonly vendors: readonly AdminVendor[];
  readonly role: PlatformRole;
}

const VENDOR_REJECTION_PRESETS = [
  'Incomplete business or store details',
  'Restricted or prohibited category',
  'Duplicate or unverifiable store identity',
] as const;

export function AdminOverviewView({
  overview,
  vendors,
  role,
}: AdminOverviewViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rejectTarget, setRejectTarget] = useState<AdminVendor | null>(null);
  const canManage = canManageVendors(role);
  const showUsersLink = canViewUsers(role);
  const showReviewsLink = canViewReviews(role);

  const pendingVendors = vendors.filter((v) => v.status === 'pending');

  const totalUsers = overview
    ? overview.usersByRole.buyer +
      overview.usersByRole.platform_support +
      overview.usersByRole.platform_ops +
      overview.usersByRole.platform_admin
    : null;

  const handleApprove = (vendorId: string): void => {
    startTransition(async () => {
      const res = await updateVendorStatusAction(vendorId, 'active');
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Vendor approved and activated');
      router.refresh();
    });
  };

  const handleRejectConfirm = async (reason: string): Promise<boolean> => {
    if (!rejectTarget) return false;
    const res = await updateVendorStatusAction(
      rejectTarget.id,
      'suspended',
      reason
    );
    if (!res.ok) {
      toast.error(res.error);
      return false;
    }
    toast.success('Vendor application rejected and suspended');
    setRejectTarget(null);
    startTransition(() => {
      router.refresh();
    });
    return true;
  };

  const usersCard = (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Platform Users
        </CardTitle>
        <Users className="size-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold tabular-nums">
          {totalUsers !== null ? totalUsers.toLocaleString() : '—'}
        </div>
        {overview ? (
          <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
            <span>{overview.usersByRole.buyer} buyers</span>
            <span>·</span>
            <span>
              {overview.usersByRole.platform_admin +
                overview.usersByRole.platform_ops +
                overview.usersByRole.platform_support}{' '}
              staff
            </span>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );

  const flaggedReviewsCard = overview ? (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Flagged Reviews
        </CardTitle>
        <Flag className="size-4 text-amber-500" />
      </CardHeader>
      <CardContent className="flex items-baseline justify-between">
        <span className="text-2xl font-bold tabular-nums">
          {overview.flaggedReviewsCount}
        </span>
        {showReviewsLink ? (
          <span className="text-xs text-primary">Moderate reviews →</span>
        ) : null}
      </CardContent>
    </Card>
  ) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Overview"
        description="Marketplace-wide GMV, vendor health, moderation queues, and pending approvals."
      />

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Platform GMV
            </CardTitle>
            <DollarSign className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {overview ? formatCurrency(overview.totalGmv) : '—'}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Excludes cancelled & refunded orders
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Orders
            </CardTitle>
            <ShoppingBag className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {overview ? overview.totalOrders.toLocaleString() : '—'}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Across all active storefronts
            </p>
          </CardContent>
        </Card>

        <Link
          href="/admin/vendors"
          className="block transition-transform hover:-translate-y-0.5"
        >
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Vendors
              </CardTitle>
              <Store className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {overview ? (
                <>
                  <div className="text-2xl font-bold tabular-nums">
                    {overview.vendorsByStatus.active} active
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span>{overview.vendorsByStatus.pending} pending</span>
                    <span>·</span>
                    <span>{overview.vendorsByStatus.suspended} suspended</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-2xl font-bold tabular-nums">—</div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {pendingVendors.length} pending application(s)
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </Link>

        {showUsersLink ? (
          <Link
            href="/admin/users"
            className="block transition-transform hover:-translate-y-0.5"
          >
            {usersCard}
          </Link>
        ) : (
          usersCard
        )}
      </div>

      {/* Content Moderation Quick Strip */}
      {overview ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/admin/products?status=suspended"
            className="block transition-transform hover:-translate-y-0.5"
          >
            <Card className="h-full">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Suspended Products
                </CardTitle>
                <PackageX className="size-4 text-destructive" />
              </CardHeader>
              <CardContent className="flex items-baseline justify-between">
                <span className="text-2xl font-bold tabular-nums">
                  {overview.suspendedProductsCount}
                </span>
                <span className="text-xs text-primary">Review catalog →</span>
              </CardContent>
            </Card>
          </Link>

          {showReviewsLink ? (
            <Link
              href="/admin/reviews?status=flagged"
              className="block transition-transform hover:-translate-y-0.5"
            >
              {flaggedReviewsCard}
            </Link>
          ) : (
            flaggedReviewsCard
          )}
        </div>
      ) : null}

      {/* User Breakdown by Role */}
      {overview ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Users by Platform Role</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ['Buyers', overview.usersByRole.buyer],
                  ['Platform Support', overview.usersByRole.platform_support],
                  ['Platform Ops', overview.usersByRole.platform_ops],
                  ['Platform Admin', overview.usersByRole.platform_admin],
                ] as const
              ).map(([label, count]) =>
                showUsersLink ? (
                  <Link
                    key={label}
                    href="/admin/users"
                    className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3 transition-colors hover:border-primary/40 hover:bg-muted/50"
                  >
                    <span className="text-sm font-medium text-muted-foreground">
                      {label}
                    </span>
                    <Badge variant="secondary" className="tabular-nums">
                      {count}
                    </Badge>
                  </Link>
                ) : (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3"
                  >
                    <span className="text-sm font-medium text-muted-foreground">
                      {label}
                    </span>
                    <Badge variant="secondary" className="tabular-nums">
                      {count}
                    </Badge>
                  </div>
                )
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Quick Pending Vendor Approval Queue */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">
              Pending Vendor Applications
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Approving a vendor automatically provisions their default MAIN
              warehouse and owner role.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/vendors">View All Vendors</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {pendingVendors.length === 0 ? (
            <EmptyState
              icon={<Clock className="size-8" />}
              title="No pending applications"
              description="All vendor applications have been reviewed."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Store Name</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Applied</TableHead>
                  {canManage ? (
                    <TableHead className="text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingVendors.map((vendor) => (
                  <TableRow key={vendor.id}>
                    <TableCell className="font-medium">{vendor.name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {vendor.slug}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={vendor.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(vendor.createdAt)}
                    </TableCell>
                    {canManage ? (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleApprove(vendor.id)}
                          >
                            <CheckCircle2 className="mr-1.5 size-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => setRejectTarget(vendor)}
                          >
                            <XCircle className="mr-1.5 size-3.5" />
                            Reject
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ModerationReasonDialog
        open={rejectTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
        title="Reject Vendor Application"
        description={`Reject and suspend "${rejectTarget?.name ?? ''}"? The store owner will be notified with the reason.`}
        confirmLabel="Reject Application"
        presets={VENDOR_REJECTION_PRESETS}
        isPending={isPending}
        onConfirm={handleRejectConfirm}
      />
    </div>
  );
}
