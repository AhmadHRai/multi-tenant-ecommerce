import type { Metadata } from 'next';
import { InfoPageShell } from '@/features/storefront/components/info-page-shell';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms governing buyers and merchants using the MTEcom marketplace platform.',
};

export default function TermsPage() {
  return (
    <InfoPageShell
      title="Terms of Service"
      summary="Clear operating terms for buyers and independent merchants participating in the MTEcom marketplace."
      updatedAt="December 2026"
      sections={[
        {
          heading: 'Marketplace Role',
          paragraphs: [
            'MTEcom provides the storefront, catalog, cart, checkout, and ERP infrastructure enabling independent vendors to list and sell products directly to buyers. Each vendor is responsible for the accuracy of their product listings, pricing, inventory levels, and fulfillment.',
          ],
        },
        {
          heading: 'Pricing & Stock Availability',
          paragraphs: [
            'All prices are listed in USD. Stock availability is validated when adding items to your cart and re-validated atomically at checkout to prevent overselling.',
          ],
        },
        {
          heading: 'Account & Conduct',
          paragraphs: [
            'Buyers and merchants must maintain accurate account information and refrain from fraudulent orders, abusive reviews, or attempts to circumvent platform security controls.',
          ],
        },
      ]}
    />
  );
}
