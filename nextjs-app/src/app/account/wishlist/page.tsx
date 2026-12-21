import type { Metadata } from 'next';

import { WishlistView } from '@/features/catalog/views/wishlist-view';

export const metadata: Metadata = {
  title: 'Wishlist | My Account | MTEcom',
};

export default function AccountWishlistPage() {
  return (
    <div className="-mx-4 -my-8 sm:-mx-6 lg:-mx-8 lg:-my-12">
      <WishlistView isAuthenticated />
    </div>
  );
}
