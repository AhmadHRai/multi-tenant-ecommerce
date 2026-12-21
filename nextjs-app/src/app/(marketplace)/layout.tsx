import type { ReactNode } from 'react';

import { CartProvider } from '@/features/cart/cart-context';
import { CartDrawer } from '@/features/cart/components/cart-drawer';
import {
  fetchCategoryTree,
  fetchHasVendorAccess,
  fetchServerCart,
  fetchServerWishlist,
  fetchUnreadNotificationCount,
} from '@/features/catalog/api';
import { CompareProvider } from '@/features/catalog/context/compare-context';
import { WishlistProvider } from '@/features/catalog/context/wishlist-context';
import { MarketplaceFooter } from '@/features/storefront/components/marketplace-footer';
import { MarketplaceHeader } from '@/features/storefront/components/marketplace-header';
import { getSession } from '@/shared/auth/session';

export default async function MarketplaceLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const session = await getSession();

  const [
    categories,
    initialCart,
    initialWishlist,
    unreadNotifications,
    hasVendorAccess,
  ] = await Promise.all([
    fetchCategoryTree(),
    fetchServerCart(),
    session ? fetchServerWishlist() : Promise.resolve([]),
    session ? fetchUnreadNotificationCount() : Promise.resolve(0),
    session ? fetchHasVendorAccess() : Promise.resolve(false),
  ]);

  return (
    <CartProvider initialCart={initialCart}>
      <WishlistProvider
        initialItems={initialWishlist}
        isAuthenticated={session !== null}
      >
        <CompareProvider>
          <div className="flex min-h-screen flex-col bg-background text-foreground">
            <MarketplaceHeader
              categories={categories}
              user={session}
              hasVendorAccess={hasVendorAccess}
              unreadNotifications={unreadNotifications}
            />
            <main className="flex-1">{children}</main>
            <MarketplaceFooter />
            <CartDrawer />
          </div>
        </CompareProvider>
      </WishlistProvider>
    </CartProvider>
  );
}
