import type { Metadata } from 'next';

import { fetchAccountNotifications } from '@/features/account/api';
import { NotificationsView } from '@/features/account/views/notifications-view';

export const metadata: Metadata = {
  title: 'Notifications | My Account | MTEcom',
};

export default async function AccountNotificationsPage() {
  const notifications = await fetchAccountNotifications();
  return <NotificationsView initialNotifications={notifications} />;
}
