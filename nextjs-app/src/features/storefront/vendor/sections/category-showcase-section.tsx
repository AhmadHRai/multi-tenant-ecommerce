import Link from 'next/link';
import { ArrowRight, Tag } from 'lucide-react';

import type {
  CategoryShowcaseConfig,
  ResolvedSectionCategory,
} from '@/features/storefront/vendor/types';
import { buildVendorHref } from '@/features/storefront/vendor/utils';
import { resolveMediaUrl } from '@/shared/lib/media';
import { cn } from '@/shared/lib/utils';

export interface CategoryShowcaseSectionProps {
  readonly title: string | null;
  readonly config: CategoryShowcaseConfig;
  readonly categories: readonly ResolvedSectionCategory[];
  readonly basePath?: string;
}

const GRID_CLASS: Record<CategoryShowcaseConfig['layout'], string> = {
  'grid-2': 'grid-cols-1 sm:grid-cols-2',
  'grid-3': 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  'grid-4': 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-4',
};

export function CategoryShowcaseSection({
  title,
  config,
  categories,
  basePath = '',
}: CategoryShowcaseSectionProps) {
  if (categories.length === 0) return null;

  const layout = config.layout ?? 'grid-4';
  const showProductCount = config.showProductCount ?? true;
  const useImage = config.imageSource !== 'none';

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {title ? (
        <h2 className="mb-6 text-2xl font-bold tracking-tight text-foreground">
          {title}
        </h2>
      ) : null}

      <div className={cn('grid gap-5', GRID_CLASS[layout])}>
        {categories.map((category) => {
          const imageUrl = useImage ? resolveMediaUrl(category.imageUrl) : null;
          return (
            <Link
              key={category.id}
              href={buildVendorHref(basePath, `/category/${category.slug}`)}
              className="group relative flex flex-col justify-end overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-primary/10">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={category.name}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center bg-primary text-primary-foreground">
                    <Tag className="size-10 opacity-80" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold text-foreground transition-colors group-hover:text-primary">
                    {category.name}
                  </h3>
                  {showProductCount && typeof category.productCount === 'number' ? (
                    <p className="text-xs text-muted-foreground">
                      {category.productCount}{' '}
                      {category.productCount === 1 ? 'product' : 'products'}
                    </p>
                  ) : null}
                </div>
                <ArrowRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
