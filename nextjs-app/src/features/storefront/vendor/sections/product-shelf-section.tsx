import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import type {
  ProductShelfConfig,
  ResolvedSectionProduct,
} from '@/features/storefront/vendor/types';
import { SectionCarousel } from '@/features/storefront/vendor/sections/section-carousel';
import { SectionProductCard } from '@/features/storefront/vendor/sections/section-product-card';
import { buildVendorHref } from '@/features/storefront/vendor/utils';
import { cn } from '@/shared/lib/utils';

export interface ProductShelfSectionProps {
  readonly title: string | null;
  readonly config: ProductShelfConfig;
  readonly products: readonly ResolvedSectionProduct[];
  readonly basePath?: string;
}

const GRID_CLASS: Record<Exclude<ProductShelfConfig['layout'], 'carousel'>, string> = {
  'grid-2': 'grid-cols-1 sm:grid-cols-2',
  'grid-3': 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  'grid-4': 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-4',
};

export function ProductShelfSection({
  title,
  config,
  products,
  basePath = '',
}: ProductShelfSectionProps) {
  if (products.length === 0) return null;

  const showPrices = config.showPrices ?? true;
  const showRatings = config.showRatings ?? true;
  const showAddToCart = config.showAddToCart ?? false;
  const layout = config.layout ?? 'grid-4';

  const cards = products.map((product) => (
    <SectionProductCard
      key={product.id}
      product={product}
      basePath={basePath}
      showPrice={showPrices}
      showRating={showRatings}
      showAddToCart={showAddToCart}
    />
  ));

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-end justify-between gap-4">
        {title ? (
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h2>
        ) : (
          <span />
        )}
        <Link
          href={buildVendorHref(basePath, '/products')}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary transition-opacity hover:opacity-80"
        >
          View all
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      {layout === 'carousel' ? (
        <SectionCarousel items={cards} ariaLabel={title ?? 'Featured products'} />
      ) : (
        <div className={cn('grid gap-5', GRID_CLASS[layout])}>{cards}</div>
      )}
    </section>
  );
}
