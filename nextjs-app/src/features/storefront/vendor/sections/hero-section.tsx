import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import type {
  HeroConfig,
  ResolvedSectionProduct,
} from '@/features/storefront/vendor/types';
import {
  buildVendorHref,
  sanitizeCssColor,
  sanitizeRelativeHref,
} from '@/features/storefront/vendor/utils';
import { SectionProductCard } from '@/features/storefront/vendor/sections/section-product-card';
import { resolveMediaUrl } from '@/shared/lib/media';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

export interface HeroSectionProps {
  readonly config: HeroConfig;
  readonly products: readonly ResolvedSectionProduct[];
  readonly basePath?: string;
}

export function HeroSection({
  config,
  products,
  basePath = '',
}: HeroSectionProps) {
  const layout = config.layout ?? 'centered';
  const bgType = config.backgroundType ?? 'color';
  const bgImageUrl =
    bgType === 'image' ? resolveMediaUrl(config.backgroundImageUrl) : null;
  const overlayOpacity =
    typeof config.overlayOpacity === 'number'
      ? Math.min(1, Math.max(0, config.overlayOpacity))
      : 0.45;
  const ctaText = config.ctaText?.trim() || 'Shop Now';
  const ctaLink = buildVendorHref(
    basePath,
    sanitizeRelativeHref(config.ctaLink, '/products')
  );

  const isSplit = layout === 'split';
  const isCentered = layout === 'centered';

  const safeBgColor = sanitizeCssColor(config.backgroundColor);
  const safeGradFrom = sanitizeCssColor(config.gradientFrom);
  const safeGradTo = sanitizeCssColor(config.gradientTo);

  const backgroundStyle: React.CSSProperties = {};
  if (bgType === 'color' && safeBgColor) {
    backgroundStyle.backgroundColor = safeBgColor;
  } else if (bgType === 'gradient' && safeGradFrom && safeGradTo) {
    backgroundStyle.backgroundImage = `linear-gradient(135deg, ${safeGradFrom}, ${safeGradTo})`;
  }

  const useLightText =
    config.textColor === 'light' ||
    (config.textColor === undefined && bgType === 'image');
  const useDarkText = config.textColor === 'dark';

  const textToneClass = useLightText
    ? 'text-primary-foreground'
    : useDarkText
      ? 'text-foreground'
      : 'text-foreground';

  const subtitleToneClass = useLightText
    ? 'text-primary-foreground/85'
    : 'text-muted-foreground';

  return (
    <section
      className={cn(
        'relative overflow-hidden border-b border-border',
        bgType === 'color' && !config.backgroundColor ? 'bg-muted/40' : ''
      )}
      style={backgroundStyle}
    >
      {bgImageUrl && !isSplit ? (
        <>
          <img
            src={bgImageUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 size-full object-cover"
          />
          <div
            className="absolute inset-0 bg-foreground"
            style={{ opacity: overlayOpacity }}
            aria-hidden="true"
          />
        </>
      ) : null}

      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div
          className={cn(
            isSplit
              ? 'grid items-center gap-10 lg:grid-cols-2'
              : isCentered
                ? 'mx-auto max-w-3xl text-center'
                : 'max-w-2xl text-left'
          )}
        >
          <div className="space-y-5">
            <h1
              className={cn(
                'text-3xl font-extrabold tracking-tight sm:text-5xl',
                textToneClass
              )}
            >
              {config.title}
            </h1>

            {config.subtitle ? (
              <p
                className={cn(
                  'text-base leading-relaxed sm:text-lg',
                  subtitleToneClass
                )}
              >
                {config.subtitle}
              </p>
            ) : null}

            <div
              className={cn(
                'pt-2 flex flex-wrap gap-3',
                isCentered ? 'justify-center' : 'justify-start'
              )}
            >
              <Button asChild size="lg" className="rounded-full px-7">
                <Link href={ctaLink}>
                  {ctaText}
                  <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          {isSplit && bgImageUrl ? (
            <div className="overflow-hidden rounded-3xl border border-border bg-muted shadow-lg">
              <img
                src={bgImageUrl}
                alt={config.title}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          ) : null}
        </div>

        {products.length > 0 ? (
          <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {products.slice(0, 6).map((product) => (
              <SectionProductCard
                key={product.id}
                product={product}
                basePath={basePath}
                compact
                showRating={false}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
