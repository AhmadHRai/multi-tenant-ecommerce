import Link from 'next/link';

import type { BannerConfig } from '@/features/storefront/vendor/types';
import {
  buildVendorHref,
  sanitizeRelativeHref,
} from '@/features/storefront/vendor/utils';
import { resolveMediaUrl } from '@/shared/lib/media';
import { cn } from '@/shared/lib/utils';

export interface BannerSectionProps {
  readonly title: string | null;
  readonly config: BannerConfig;
  readonly basePath?: string;
}

const SIZE_CLASS: Record<BannerConfig['size'], string> = {
  small: 'max-h-[200px]',
  medium: 'max-h-[400px]',
  full: 'min-h-[60vh] max-h-screen',
};

export function BannerSection({
  title,
  config,
  basePath = '',
}: BannerSectionProps) {
  const imageUrl = resolveMediaUrl(config.imageUrl);
  if (!imageUrl) return null;

  const size = config.size ?? 'medium';
  const objectFit = config.objectFit === 'contain' ? 'object-contain' : 'object-cover';
  const sanitizedLink = config.link ? sanitizeRelativeHref(config.link, '') : '';
  const safeLink = sanitizedLink
    ? buildVendorHref(basePath, sanitizedLink)
    : '';

  const content = (
    <div
      className={cn(
        'relative w-full overflow-hidden rounded-2xl border border-border bg-muted',
        SIZE_CLASS[size]
      )}
    >
      <img
        src={imageUrl}
        alt={config.altText || title || 'Promotional banner'}
        loading="lazy"
        className={cn('size-full', objectFit, SIZE_CLASS[size])}
      />
    </div>
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {title ? (
        <h2 className="mb-4 text-xl font-bold tracking-tight text-foreground">
          {title}
        </h2>
      ) : null}

      {safeLink ? (
        <Link
          href={safeLink}
          className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </section>
  );
}
