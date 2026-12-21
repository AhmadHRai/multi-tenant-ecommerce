import type { Metadata } from 'next';
import { InfoPageShell } from '@/features/storefront/components/info-page-shell';

export const metadata: Metadata = {
  title: 'Shipping & Delivery',
  description: 'How per-vendor shipping fees, warehouse fulfillment, and shipment tracking work.',
};

export default function ShippingPage() {
  return (
    <InfoPageShell
      title="Shipping & Delivery"
      summary="Transparent per-vendor shipping rates and real-time shipment tracking from merchant warehouses to your door."
      updatedAt="December 2026"
      sections={[
        {
          heading: 'Per-Vendor Shipping Rates',
          paragraphs: [
            'Because each merchant ships directly from their own warehouse network, shipping fees are calculated per vendor in your cart and displayed clearly before checkout.',
          ],
        },
        {
          heading: 'Processing & Fulfillment',
          paragraphs: [
            'Inventory is reserved immediately when your order is confirmed. Vendors transition orders through Confirmed, Processing, Packed, and Shipped stages, attaching carrier details and tracking numbers as soon as parcels leave the warehouse.',
          ],
        },
        {
          heading: 'Tracking Multiple Shipments',
          paragraphs: [
            'When a single checkout includes multiple vendors, each vendor order appears individually in your Buyer Account with its own status timeline and carrier tracking link.',
          ],
        },
      ]}
    />
  );
}
