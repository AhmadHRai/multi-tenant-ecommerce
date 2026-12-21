import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, RotateCcw, Truck } from 'lucide-react';

import { fetchVendorBySlug } from '@/features/storefront/vendor/api';
import {
  buildVendorHref,
  resolveVendorBasePath,
} from '@/features/storefront/vendor/utils';
import { Button } from '@/shared/ui/button';
import { Separator } from '@/shared/ui/separator';

export const metadata: Metadata = {
  title: 'Store Policies',
  description: 'Return and shipping policies for this storefront.',
};

export default async function VendorPoliciesPage({
  params,
}: {
  readonly params: Promise<{ readonly vendorSlug: string }>;
}) {
  const { vendorSlug } = await params;
  const vendor = await fetchVendorBySlug(vendorSlug);

  if (!vendor || vendor.status !== 'active') {
    notFound();
  }

  const headersList = await headers();
  const basePath = resolveVendorBasePath(
    vendorSlug,
    headersList.get('host'),
    process.env.NEXT_PUBLIC_ROOT_DOMAIN
  );
  const returnPolicy = vendor.returnPolicy?.trim() ?? '';
  const shippingPolicy = vendor.shippingPolicy?.trim() ?? '';

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3">
          <Link href={buildVendorHref(basePath, '/')}>
            <ArrowLeft className="mr-1.5 size-4" aria-hidden="true" />
            Back to {vendor.name}
          </Link>
        </Button>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Store Policies
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Shipping and return guidelines published by {vendor.name}.
        </p>
      </div>

      <div className="space-y-8">
        <section
          id="shipping"
          className="scroll-mt-24 rounded-2xl border border-border bg-card p-6 text-card-foreground sm:p-8"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Truck className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                Shipping Policy
              </h2>
              <p className="text-xs text-muted-foreground">
                Processing times, carriers, and delivery expectations
              </p>
            </div>
          </div>

          <Separator className="my-5" />

          {shippingPolicy.length > 0 ? (
            <div className="whitespace-pre-line text-sm leading-7 text-muted-foreground">
              {shippingPolicy}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {vendor.name} has not published a custom shipping policy yet.
              Standard marketplace fulfillment terms apply.
            </p>
          )}
        </section>

        <section
          id="returns"
          className="scroll-mt-24 rounded-2xl border border-border bg-card p-6 text-card-foreground sm:p-8"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <RotateCcw className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                Return &amp; Refund Policy
              </h2>
              <p className="text-xs text-muted-foreground">
                Return windows, item condition, and refund timelines
              </p>
            </div>
          </div>

          <Separator className="my-5" />

          {returnPolicy.length > 0 ? (
            <div className="whitespace-pre-line text-sm leading-7 text-muted-foreground">
              {returnPolicy}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {vendor.name} has not published a custom return policy yet.
              Eligible delivered orders can be requested for return from your
              buyer account.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
