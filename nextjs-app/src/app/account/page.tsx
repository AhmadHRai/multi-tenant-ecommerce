import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import {
  fetchBuyerAddressesPage,
  fetchBuyerOrdersPage,
} from '@/features/account/api';
import { ProfileView } from '@/features/account/views/profile-view';
import { fetchUnreadNotificationCount } from '@/features/catalog/api';
import { getSession } from '@/shared/auth/session';

export const metadata: Metadata = {
  title: 'My Account | MTEcom',
};

export default async function AccountProfilePage() {
  const session = await getSession();
  if (!session) {
    redirect('/login?redirect=/account');
  }

  const [ordersPage, addressesPage, unreadNotifications] = await Promise.all([
    fetchBuyerOrdersPage({ page: 1, limit: 1 }),
    fetchBuyerAddressesPage({ page: 1, limit: 1 }),
    fetchUnreadNotificationCount(),
  ]);

  return (
    <ProfileView
      user={session}
      ordersCount={ordersPage.meta.total}
      addressesCount={addressesPage.meta.total}
      unreadNotifications={unreadNotifications}
    />
  );
}
