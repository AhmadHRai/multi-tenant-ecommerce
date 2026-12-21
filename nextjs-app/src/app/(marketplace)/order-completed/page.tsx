import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { fetchSessionOrdersAction } from '@/features/checkout/actions';
import { OrderCompletedView } from '@/features/checkout/views/order-completed-view';
import { getSession } from '@/shared/auth/session';

export const metadata: Metadata = {
  title: 'Order Completed',
  description: 'Your multi-vendor order confirmation.',
};

interface OrderCompletedPageProps {
  readonly searchParams: Promise<{ readonly sessionId?: string }>;
}

export default async function OrderCompletedPage({
  searchParams,
}: OrderCompletedPageProps) {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  const { sessionId } = await searchParams;
  if (!sessionId) {
    redirect('/account/orders');
  }

  const ordersResult = await fetchSessionOrdersAction(sessionId);
  const orders = ordersResult.ok ? ordersResult.data : [];

  return <OrderCompletedView sessionId={sessionId} orders={orders} />;
}
