import { ArrowLeft, Store } from 'lucide-react';

import { getMainMarketplaceUrl } from '@/features/storefront/vendor/utils';
import { Button } from '@/shared/ui/button';

export default function VendorNotFound() {
  const marketplaceUrl = getMainMarketplaceUrl();

  return (
    <div
      data-theme="default-light"
      className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-16 text-foreground"
    >
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-muted text-primary">
          <Store className="size-7" aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          404 — Store Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          We couldn&apos;t find this storefront
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The store address may have changed or no longer exists. Explore
          verified sellers and products on the main marketplace.
        </p>
        <div className="mt-7">
          <Button asChild size="lg">
            <a href={marketplaceUrl}>
              <ArrowLeft className="mr-2 size-4" aria-hidden="true" />
              Go to Main Marketplace
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
