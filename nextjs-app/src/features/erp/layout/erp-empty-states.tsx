import Link from 'next/link';
import { Clock, ShieldAlert, Store } from 'lucide-react';

import type { VendorMembership } from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { StatusBadge } from '@/shared/ui/status-badge';

export function ErpNoVendorState() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-lg border-border">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Store className="size-6" />
          </div>
          <CardTitle className="text-xl">No Merchant Store Found</CardTitle>
          <CardDescription>
            Your account is not currently linked to an active store. Apply to
            become a vendor or return to the marketplace.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-center gap-3">
          <Button asChild>
            <Link href="/account/become-vendor">Apply as a Vendor</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">Back to Marketplace</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export function ErpPendingVendorState({
  memberships,
}: {
  readonly memberships: readonly VendorMembership[];
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-lg border-border">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-chart-4/15 text-foreground">
            <Clock className="size-6" />
          </div>
          <CardTitle className="text-xl">
            Vendor Application Under Review
          </CardTitle>
          <CardDescription>
            Your store application is awaiting platform approval. Once approved,
            your Merchant ERP workspace will unlock automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
            {memberships.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">{m.vendor.name}</p>
                  <p className="text-xs text-muted-foreground">
                    /{m.vendor.slug}
                  </p>
                </div>
                <StatusBadge status={m.vendor.status} />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button variant="outline" asChild>
              <Link href="/account/become-vendor">View Application Status</Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link href="/">Back to Marketplace</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ErpSuspendedVendorState({
  memberships,
}: {
  readonly memberships: readonly VendorMembership[];
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-lg border-destructive/30">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <ShieldAlert className="size-6" />
          </div>
          <CardTitle className="text-xl">Store Access Suspended</CardTitle>
          <CardDescription>
            Your store or team membership is currently suspended. Contact
            platform support for assistance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
            {memberships.map((m) => (
              <div key={m.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-foreground">
                    {m.vendor.name}
                  </span>
                  <StatusBadge status="suspended" />
                </div>
                {m.vendor.suspensionReason ? (
                  <p className="text-xs text-destructive">
                    Reason: {m.vendor.suspensionReason}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
          <div className="flex justify-center">
            <Button variant="outline" asChild>
              <Link href="/">Return to Marketplace</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ErpAccessDeniedState({
  moduleName,
}: {
  readonly moduleName: string;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Card className="w-full max-w-md border-border">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <ShieldAlert className="size-6" />
          </div>
          <CardTitle className="text-lg">Access Restricted</CardTitle>
          <CardDescription>
            Your current store role does not include permission to view{' '}
            {moduleName}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Button variant="outline" asChild>
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
