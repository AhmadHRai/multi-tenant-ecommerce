import Link from 'next/link';
import { ArrowUpRight, Store } from 'lucide-react';

import type { VendorSummary } from '@/features/catalog/types';
import { getVendorStorefrontUrl } from '@/features/catalog/utils';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Button } from '@/shared/ui/button';

export interface FeaturedVendorsSectionProps {
  readonly vendors: readonly VendorSummary[];
}

export function FeaturedVendorsSection({ vendors }: FeaturedVendorsSectionProps) {
  if (vendors.length === 0) return null;

  return (
    <section className="border-y border-border bg-muted/25 py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Featured Storefronts
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Visit each merchant&apos;s dedicated subdomain storefront while keeping one shared cart.
            </p>
          </div>

          <Button asChild variant="outline" size="sm" className="rounded-full">
            <Link href="/account/become-vendor">Become a Vendor</Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {vendors.slice(0, 6).map((vendor) => {
            const logoUrl = resolveMediaUrl(vendor.logoUrl);
            const storefrontUrl = getVendorStorefrontUrl(vendor.slug);

            return (
              <div
                key={vendor.id}
                className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div className="flex items-start gap-4">
                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted text-primary">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={vendor.name}
                        className="size-full object-cover"
                      />
                    ) : (
                      <Store className="size-6" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h3 className="truncate text-base font-semibold text-foreground">
                      {vendor.name}
                    </h3>
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {vendor.description ||
                        'Verified independent merchant with direct warehouse fulfillment.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-4">
                  <Link
                    href={`/products?vendor=${vendor.id}`}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Filter in marketplace
                  </Link>
                  <a
                    href={storefrontUrl}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                  >
                    <span>Visit storefront</span>
                    <ArrowUpRight className="size-4" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
