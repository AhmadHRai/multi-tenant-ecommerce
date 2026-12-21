import type { Metadata } from 'next';

import { fetchBuyerOrders } from '@/features/account/api';
import { OrdersView } from '@/features/account/views/orders-view';

export const metadata: Metadata = {
  title: 'Orders | My Account | MTEcom',
};

export default async function AccountOrdersPage() {
  const orders = await fetchBuyerOrders();
  return <OrdersView orders={orders} />;
}
