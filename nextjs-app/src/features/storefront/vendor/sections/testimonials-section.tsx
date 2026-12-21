import { Quote, Star } from 'lucide-react';

import type {
  ResolvedSectionTestimonial,
  TestimonialsConfig,
} from '@/features/storefront/vendor/types';
import { SectionCarousel } from '@/features/storefront/vendor/sections/section-carousel';
import { formatDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';

export interface TestimonialsSectionProps {
  readonly title: string | null;
  readonly config: TestimonialsConfig;
  readonly testimonials: readonly ResolvedSectionTestimonial[];
}

const GRID_CLASS: Record<Exclude<TestimonialsConfig['layout'], 'carousel'>, string> = {
  'grid-2': 'grid-cols-1 md:grid-cols-2',
  'grid-3': 'grid-cols-1 md:grid-cols-3',
};

function getFirstName(fullName: string | null | undefined): string {
  const trimmed = (fullName ?? '').trim();
  if (!trimmed) return 'Verified Buyer';
  return trimmed.split(/\s+/)[0] ?? 'Verified Buyer';
}

export function TestimonialsSection({
  title,
  config,
  testimonials,
}: TestimonialsSectionProps) {
  if (testimonials.length === 0) return null;

  const layout = config.layout ?? 'grid-3';
  const showAvatar = config.showAvatar ?? true;
  const showDate = config.showDate ?? false;

  const cards = testimonials.map((item) => {
    const firstName = getFirstName(item.user?.name);
    const initial = firstName.charAt(0).toUpperCase();
    const clampedRating = Math.min(5, Math.max(1, Math.round(item.rating)));

    return (
      <article
        key={item.id}
        className="flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-6 text-card-foreground"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div
              className="flex items-center gap-0.5 text-primary"
              aria-label={`Rated ${clampedRating} out of 5 stars`}
            >
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={cn(
                    'size-4',
                    i < clampedRating
                      ? 'fill-primary text-primary'
                      : 'text-muted-foreground/30'
                  )}
                  aria-hidden="true"
                />
              ))}
            </div>
            <Quote
              className="size-5 text-muted-foreground/30"
              aria-hidden="true"
            />
          </div>

          {item.title ? (
            <h3 className="text-base font-semibold text-foreground">
              {item.title}
            </h3>
          ) : null}

          {item.body ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              &ldquo;{item.body}&rdquo;
            </p>
          ) : null}
        </div>

        <div className="mt-5 flex items-center gap-3 border-t border-border pt-4">
          {showAvatar ? (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
              {initial}
            </span>
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {firstName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {item.product?.title ? `on ${item.product.title}` : 'Verified purchase'}
              {showDate && item.createdAt ? ` · ${formatDate(item.createdAt)}` : ''}
            </p>
          </div>
        </div>
      </article>
    );
  });

  return (
    <section className="border-t border-border bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="mb-6 text-2xl font-bold tracking-tight text-foreground">
          {title || 'What Customers Say'}
        </h2>

        {layout === 'carousel' ? (
          <SectionCarousel
            items={cards}
            itemClassName="basis-full sm:basis-1/2 lg:basis-1/3"
            ariaLabel={title ?? 'Customer testimonials'}
          />
        ) : (
          <div className={cn('grid gap-5', GRID_CLASS[layout])}>{cards}</div>
        )}
      </div>
    </section>
  );
}
