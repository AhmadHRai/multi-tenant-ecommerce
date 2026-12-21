import type { Metadata } from 'next';

import { fetchBuyerAddresses } from '@/features/account/api';
import { AddressesView } from '@/features/account/views/addresses-view';

export const metadata: Metadata = {
  title: 'Saved Addresses | My Account | MTEcom',
};

export default async function AccountAddressesPage() {
  const addresses = await fetchBuyerAddresses();
  return <AddressesView initialAddresses={addresses} />;
}
