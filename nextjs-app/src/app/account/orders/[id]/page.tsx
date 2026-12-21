import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { fetchBuyerOrderDetail } from '@/features/account/api';
import { OrderDetailView } from '@/features/account/views/order-detail-view';

export const metadata: Metadata = {
  title: 'Order Details | My Account | MTEcom',
};

export default async function AccountOrderDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  const { id } = await params;
  const order = await fetchBuyerOrderDetail(id);
  if (!order) {
    notFound();
  }
  return <OrderDetailView order={order} />;
}
