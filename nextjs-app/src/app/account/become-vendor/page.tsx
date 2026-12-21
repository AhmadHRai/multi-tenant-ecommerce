import type { Metadata } from 'next';

import { fetchMyVendors } from '@/features/account/api';
import { BecomeVendorView } from '@/features/account/views/become-vendor-view';

export const metadata: Metadata = {
  title: 'Become a Vendor | My Account | MTEcom',
};

export default async function AccountBecomeVendorPage() {
  const vendors = await fetchMyVendors();
  return <BecomeVendorView initialVendors={vendors} />;
}
