import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';

import type {
  NewArrivalsConfig,
  ResolvedSectionProduct,
} from '@/features/storefront/vendor/types';
import { SectionCarousel } from '@/features/storefront/vendor/sections/section-carousel';
import { SectionProductCard } from '@/features/storefront/vendor/sections/section-product-card';
import { buildVendorHref } from '@/features/storefront/vendor/utils';
import { cn } from '@/shared/lib/utils';

export interface NewArrivalsSectionProps {
  readonly title: string | null;
  readonly config: NewArrivalsConfig;
  readonly products: readonly ResolvedSectionProduct[];
  readonly basePath?: string;
}

const GRID_CLASS: Record<Exclude<NewArrivalsConfig['layout'], 'carousel'>, string> = {
  'grid-3': 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  'grid-4': 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-4',
};

export function NewArrivalsSection({
  title,
  config,
  products,
  basePath = '',
}: NewArrivalsSectionProps) {
  if (products.length === 0) return null;

  const layout = config.layout ?? 'grid-4';
  const showPrices = config.showPrices ?? true;
  const showRatings = config.showRatings ?? true;

  const cards = products.map((product) => (
    <SectionProductCard
      key={product.id}
      product={product}
      basePath={basePath}
      showPrice={showPrices}
      showRating={showRatings}
    />
  ));

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            {title || 'New Arrivals'}
          </h2>
        </div>
        <Link
          href={buildVendorHref(basePath, '/products?sort=newest')}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary transition-opacity hover:opacity-80"
        >
          Shop newest
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      {layout === 'carousel' ? (
        <SectionCarousel items={cards} ariaLabel={title ?? 'New arrivals'} />
      ) : (
        <div className={cn('grid gap-5', GRID_CLASS[layout])}>{cards}</div>
      )}
    </section>
  );
}
