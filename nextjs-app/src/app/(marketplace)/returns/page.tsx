import type { Metadata } from 'next';
import { InfoPageShell } from '@/features/storefront/components/info-page-shell';

export const metadata: Metadata = {
  title: 'Returns & Refunds',
  description: 'Eligibility, return request workflow, and refund timelines for MTEcom orders.',
};

export default function ReturnsPage() {
  return (
    <InfoPageShell
      title="Returns & Refunds"
      summary="Straightforward return requests directly from your delivered orders, backed by merchant-level return policies."
      updatedAt="December 2026"
      sections={[
        {
          heading: 'Requesting a Return',
          paragraphs: [
            'Once an order is marked Delivered, you can initiate a return directly from the order detail page in your Buyer Account. Provide a brief reason so the merchant can review and approve your request promptly.',
          ],
        },
        {
          heading: 'Vendor Return Policies',
          paragraphs: [
            'Each vendor publishes their specific return window and condition guidelines on their storefront Policies page. Platform-wide buyer protections apply whenever a shipment arrives damaged or materially different from its listing.',
          ],
        },
        {
          heading: 'Refund Processing',
          paragraphs: [
            'After a vendor approves a return and confirms receipt or restocking of the returned goods, the order status updates to Refunded and your payment is credited back to the original payment method.',
          ],
        },
      ]}
    />
  );
}
