import { Flame } from 'lucide-react';

import type {
  HotDealsConfig,
  ResolvedSectionProduct,
} from '@/features/storefront/vendor/types';
import { SectionCarousel } from '@/features/storefront/vendor/sections/section-carousel';
import { SectionProductCard } from '@/features/storefront/vendor/sections/section-product-card';
import { cn } from '@/shared/lib/utils';

export interface HotDealsSectionProps {
  readonly title: string | null;
  readonly config: HotDealsConfig;
  readonly products: readonly ResolvedSectionProduct[];
  readonly basePath?: string;
}

const GRID_CLASS: Record<Exclude<HotDealsConfig['layout'], 'carousel'>, string> = {
  'grid-3': 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  'grid-4': 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-4',
};

export function HotDealsSection({
  title,
  config,
  products,
  basePath = '',
}: HotDealsSectionProps) {
  if (products.length === 0) return null;

  const layout = config.layout ?? 'grid-4';
  const showPrices = config.showPrices ?? true;
  const showRatings = config.showRatings ?? true;
  const badgeText = config.badgeText?.trim() || 'HOT DEAL';

  const cards = products.map((product) => (
    <SectionProductCard
      key={product.id}
      product={product}
      basePath={basePath}
      showPrice={showPrices}
      showRating={showRatings}
      badgeText={badgeText}
      badgeColor={config.badgeColor}
      badgeTextColor={config.badgeTextColor}
      urgencyText={config.urgencyText}
    />
  ));

  return (
    <section className="border-y border-border bg-muted/35">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Flame className="size-5" aria-hidden="true" />
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            {title || 'Hot Deals'}
          </h2>
        </div>

        {layout === 'carousel' ? (
          <SectionCarousel items={cards} ariaLabel={title ?? 'Hot deals'} />
        ) : (
          <div className={cn('grid gap-5', GRID_CLASS[layout])}>{cards}</div>
        )}
      </div>
    </section>
  );
}
