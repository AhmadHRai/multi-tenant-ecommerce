import type { Metadata } from 'next';

import { WishlistView } from '@/features/catalog/views/wishlist-view';
import { getSession } from '@/shared/auth/session';

export const metadata: Metadata = {
  title: 'Wishlist',
  description: 'View and manage your saved marketplace products.',
};

export default async function WishlistPage() {
  const session = await getSession();
  return <WishlistView isAuthenticated={session !== null} />;
}
