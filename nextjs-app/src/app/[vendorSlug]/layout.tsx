import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { CartProvider } from '@/features/cart/cart-context';
import { CartDrawer } from '@/features/cart/components/cart-drawer';
import {
  fetchHasVendorAccess,
  fetchServerCart,
  fetchServerWishlist,
} from '@/features/catalog/api';
import { CompareProvider } from '@/features/catalog/context/compare-context';
import { WishlistProvider } from '@/features/catalog/context/wishlist-context';
import {
  fetchVendorBySlug,
  fetchVendorCategories,
} from '@/features/storefront/vendor/api';
import { StoreUnavailable } from '@/features/storefront/vendor/store-unavailable';
import {
  resolveAnnouncementBar,
  resolveVendorBasePath,
  resolveVendorDataTheme,
  validateSocialLinks,
} from '@/features/storefront/vendor/utils';
import { VendorFooter } from '@/features/storefront/vendor/vendor-footer';
import { VendorHeader } from '@/features/storefront/vendor/vendor-header';
import { getSession } from '@/shared/auth/session';

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly vendorSlug: string }>;
}): Promise<Metadata> {
  const { vendorSlug } = await params;
  const vendor = await fetchVendorBySlug(vendorSlug);
  if (!vendor) {
    return { title: 'Store Not Found' };
  }
  return {
    title: {
      default: vendor.name,
      template: `%s | ${vendor.name}`,
    },
    description:
      vendor.description ?? `Shop ${vendor.name} on MTEcom Marketplace.`,
  };
}

export default async function VendorStorefrontLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly vendorSlug: string }>;
}) {
  const { vendorSlug } = await params;
  const vendor = await fetchVendorBySlug(vendorSlug);

  if (!vendor) {
    notFound();
  }

  if (vendor.status !== 'active') {
    return (
      <StoreUnavailable storeName={vendor.name} status={vendor.status} />
    );
  }

  const dataTheme = resolveVendorDataTheme(vendor.theme);
  const announcementBar = resolveAnnouncementBar(vendor.theme);
  const socialLinks = validateSocialLinks(vendor.socialLinks);
  const headersList = await headers();
  const basePath = resolveVendorBasePath(
    vendorSlug,
    headersList.get('host'),
    process.env.NEXT_PUBLIC_ROOT_DOMAIN
  );

  const session = await getSession();

  const [vendorCategories, initialCart, initialWishlist, hasVendorAccess] =
    await Promise.all([
      fetchVendorCategories(vendor.id),
      fetchServerCart(),
      session ? fetchServerWishlist() : Promise.resolve([]),
      session ? fetchHasVendorAccess() : Promise.resolve(false),
    ]);

  return (
    <CartProvider initialCart={initialCart}>
      <WishlistProvider
        initialItems={initialWishlist}
        isAuthenticated={session !== null}
      >
        <CompareProvider>
          <div
            data-theme={dataTheme}
            className="flex min-h-screen flex-col bg-background text-foreground"
          >
            {announcementBar ? (
              <div
                role="region"
                aria-label="Store announcement"
                className="w-full px-4 py-2 text-center text-xs font-medium sm:text-sm bg-primary text-primary-foreground"
                style={{
                  ...(announcementBar.backgroundColor
                    ? { backgroundColor: announcementBar.backgroundColor }
                    : {}),
                  ...(announcementBar.textColor
                    ? { color: announcementBar.textColor }
                    : {}),
                }}
              >
                <p className="mx-auto max-w-7xl">{announcementBar.text}</p>
              </div>
            ) : null}

            <VendorHeader
              vendorName={vendor.name}
              vendorLogoUrl={vendor.logoUrl}
              categories={vendorCategories}
              user={session}
              hasVendorAccess={hasVendorAccess}
              basePath={basePath}
            />

            <main className="flex-1">{children}</main>

            <VendorFooter
              vendorName={vendor.name}
              vendorDescription={vendor.description}
              vendorLogoUrl={vendor.logoUrl}
              socialLinks={socialLinks}
              basePath={basePath}
            />

            <CartDrawer />
          </div>
        </CompareProvider>
      </WishlistProvider>
    </CartProvider>
  );
}
