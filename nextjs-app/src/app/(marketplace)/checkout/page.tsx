import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { fetchAddressesAction } from '@/features/checkout/actions';
import { CheckoutView } from '@/features/checkout/views/checkout-view';
import { getSession } from '@/shared/auth/session';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Complete your multi-vendor order.',
};

export default async function CheckoutPage() {
  const session = await getSession();
  if (!session) {
    redirect('/login?redirect=/checkout');
  }

  const addressesResult = await fetchAddressesAction();
  const initialAddresses = addressesResult.ok ? addressesResult.data : [];

  return <CheckoutView initialAddresses={initialAddresses} />;
}
