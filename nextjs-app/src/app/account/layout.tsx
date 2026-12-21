import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/features/account/components/account-shell';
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
import { getCurrentPath, getSession } from '@/shared/auth/session';

export default async function AccountLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    const currentPath = await getCurrentPath();
    const safeRedirect = currentPath.startsWith('/account')
      ? currentPath
      : '/account';
    redirect(`/login?redirect=${encodeURIComponent(safeRedirect)}`);
  }

  const [
    categories,
    initialCart,
    initialWishlist,
    unreadNotifications,
    hasVendorAccess,
  ] = await Promise.all([
    fetchCategoryTree(),
    fetchServerCart(),
    fetchServerWishlist(),
    fetchUnreadNotificationCount(),
    fetchHasVendorAccess(),
  ]);

  return (
    <CartProvider initialCart={initialCart}>
      <WishlistProvider initialItems={initialWishlist} isAuthenticated>
        <CompareProvider>
          <div className="flex min-h-screen flex-col bg-background text-foreground">
            <MarketplaceHeader
              categories={categories}
              user={session}
              hasVendorAccess={hasVendorAccess}
              unreadNotifications={unreadNotifications}
            />
            <main className="flex-1">
              <AccountShell
                user={session}
                unreadNotifications={unreadNotifications}
              >
                {children}
              </AccountShell>
            </main>
            <MarketplaceFooter />
            <CartDrawer />
          </div>
        </CompareProvider>
      </WishlistProvider>
    </CartProvider>
  );
}
