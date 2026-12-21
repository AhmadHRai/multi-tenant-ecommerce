import type { Metadata } from 'next';
import { InfoPageShell } from '@/features/storefront/components/info-page-shell';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description: 'Answers about multi-vendor orders, stock reservation, shipping, and verified reviews.',
};

export default function FaqPage() {
  return (
    <InfoPageShell
      title="Frequently Asked Questions"
      summary="How multi-vendor carts, real-time warehouse stock, coupons, and verified reviews work across MTEcom."
      sections={[
        {
          heading: 'Can I buy from multiple vendors in one checkout?',
          paragraphs: [
            'Yes. Your cart holds items from any number of active vendors across the root marketplace and individual vendor subdomains. At checkout, MTEcom splits your session into one order per vendor so each merchant can pack and ship independently.',
          ],
        },
        {
          heading: 'How are discounts and vendor coupons applied?',
          paragraphs: [
            'Every product discount displayed on MTEcom reflects a genuine compare-at price configured by the merchant. Vendor-specific coupon codes can be applied per vendor group in your cart before placing your order.',
          ],
        },
        {
          heading: 'Who can leave a product review?',
          paragraphs: [
            'Only buyers with a verified purchase order item for a product can submit a review. One review is allowed per buyer per product and can be updated if your experience changes.',
          ],
        },
        {
          heading: 'How do I open a store on MTEcom?',
          paragraphs: [
            'Sign in to your account and visit Become a Vendor. Once approved by platform operations, you receive your own themed storefront subdomain and full access to the Merchant ERP dashboard.',
          ],
        },
      ]}
    />
  );
}
