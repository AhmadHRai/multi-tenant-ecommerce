import { AlertTriangle, ArrowLeft, Clock, Store } from 'lucide-react';

import type { VendorStatus } from '@/features/storefront/vendor/types';
import { getMainMarketplaceUrl } from '@/features/storefront/vendor/utils';
import { Button } from '@/shared/ui/button';

export interface StoreUnavailableProps {
  readonly storeName: string;
  readonly status: Exclude<VendorStatus, 'active'>;
}

const STATUS_COPY: Record<
  Exclude<VendorStatus, 'active'>,
  {
    readonly badge: string;
    readonly heading: string;
    readonly description: string;
  }
> = {
  pending: {
    badge: 'Coming Soon',
    heading: 'This storefront is getting ready',
    description:
      'The merchant is currently setting up their store and awaiting verification. Check back soon or explore other stores on the marketplace.',
  },
  suspended: {
    badge: 'Temporarily Unavailable',
    heading: 'This store is currently unavailable',
    description:
      'This storefront has been temporarily paused. Any existing orders continue to be tracked in your buyer account.',
  },
  deleted: {
    badge: 'Store Closed',
    heading: 'This storefront is no longer active',
    description:
      'The merchant has closed this storefront. Browse thousands of products from other verified sellers on the main marketplace.',
  },
};

export function StoreUnavailable({ storeName, status }: StoreUnavailableProps) {
  const copy = STATUS_COPY[status];
  const marketplaceUrl = getMainMarketplaceUrl();
  const Icon = status === 'pending' ? Clock : AlertTriangle;

  return (
    <div
      data-theme="default-light"
      className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-16 text-foreground"
    >
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-muted text-primary">
          <Icon className="size-7" aria-hidden="true" />
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
          <Store className="size-3.5" aria-hidden="true" />
          {copy.badge}
        </span>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {storeName}
        </h1>
        <p className="mt-2 text-base font-medium text-foreground/90">
          {copy.heading}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {copy.description}
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild size="lg">
            <a href={marketplaceUrl}>
              <ArrowLeft className="mr-2 size-4" aria-hidden="true" />
              Back to Main Marketplace
            </a>
          </Button>
          <Button asChild variant="outline" size="lg">
            <a href={`${marketplaceUrl}/account/orders`}>View My Orders</a>
          </Button>
        </div>
      </div>
    </div>
  );
}
