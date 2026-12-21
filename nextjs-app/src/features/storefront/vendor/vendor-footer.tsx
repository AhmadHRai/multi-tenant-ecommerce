import Link from 'next/link';
import { ExternalLink, Store } from 'lucide-react';

import type { VendorSocialLinks } from '@/features/storefront/vendor/types';
import {
  buildVendorHref,
  getMainMarketplaceUrl,
  getVendorMonogram,
} from '@/features/storefront/vendor/utils';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Separator } from '@/shared/ui/separator';

export interface VendorFooterProps {
  readonly vendorName: string;
  readonly vendorDescription: string | null;
  readonly vendorLogoUrl: string | null;
  readonly socialLinks: VendorSocialLinks;
  readonly basePath?: string;
}

const SOCIAL_LABELS: ReadonlyArray<{
  readonly key: keyof VendorSocialLinks;
  readonly label: string;
}> = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'twitter', label: 'X / Twitter' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'youtube', label: 'YouTube' },
];

export function VendorFooter({
  vendorName,
  vendorDescription,
  vendorLogoUrl,
  socialLinks,
  basePath = '',
}: VendorFooterProps) {
  const logoSrc = resolveMediaUrl(vendorLogoUrl);
  const monogram = getVendorMonogram(vendorName);
  const marketplaceUrl = getMainMarketplaceUrl();
  const activeSocials = SOCIAL_LABELS.filter(
    (entry) => typeof socialLinks[entry.key] === 'string'
  );
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-border bg-card text-card-foreground">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          {/* Store identity */}
          <div className="space-y-3">
            <Link
              href={buildVendorHref(basePath, '/')}
              className="inline-flex items-center gap-2.5"
            >
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={vendorName}
                  className="size-9 rounded-xl border border-border object-cover"
                />
              ) : (
                <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                  {monogram}
                </span>
              )}
              <span className="text-lg font-bold tracking-tight text-foreground">
                {vendorName}
              </span>
            </Link>
            {vendorDescription ? (
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                {vendorDescription}
              </p>
            ) : (
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                Official storefront on MTEcom Marketplace.
              </p>
            )}
          </div>

          {/* Store Navigation & Policies */}
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Shop
              </h2>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <Link
                    href={buildVendorHref(basePath, '/')}
                    className="transition-colors hover:text-foreground"
                  >
                    Store Home
                  </Link>
                </li>
                <li>
                  <Link
                    href={buildVendorHref(basePath, '/products')}
                    className="transition-colors hover:text-foreground"
                  >
                    All Products
                  </Link>
                </li>
                <li>
                  <a
                    href={`${marketplaceUrl}/cart`}
                    className="transition-colors hover:text-foreground"
                  >
                    Shopping Cart
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Policies
              </h2>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <Link
                    href={buildVendorHref(basePath, '/policies#returns')}
                    className="transition-colors hover:text-foreground"
                  >
                    Return Policy
                  </Link>
                </li>
                <li>
                  <Link
                    href={buildVendorHref(basePath, '/policies#shipping')}
                    className="transition-colors hover:text-foreground"
                  >
                    Shipping Policy
                  </Link>
                </li>
                <li>
                  <a
                    href={marketplaceUrl}
                    className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
                  >
                    Main Marketplace
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Social Links */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Connect
            </h2>
            {activeSocials.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {activeSocials.map(({ key, label }) => {
                  const url = socialLinks[key];
                  if (!url) return null;
                  return (
                    <a
                      key={key}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent hover:text-accent-foreground"
                    >
                      {label}
                      <ExternalLink className="size-3 opacity-70" aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Follow {vendorName} for new arrivals and store updates.
              </p>
            )}
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col items-center justify-between gap-3 text-xs text-muted-foreground sm:flex-row">
          <p>
            © {year} {vendorName}. All rights reserved.
          </p>
          <a
            href={marketplaceUrl}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <Store className="size-3.5" aria-hidden="true" />
            Powered by MTEcom Marketplace
          </a>
        </div>
      </div>
    </footer>
  );
}
