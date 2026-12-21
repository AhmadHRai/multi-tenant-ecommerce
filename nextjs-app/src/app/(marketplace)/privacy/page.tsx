import type { Metadata } from 'next';
import { InfoPageShell } from '@/features/storefront/components/info-page-shell';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How MTEcom collects, protects, and uses account, cart, and order data.',
};

export default function PrivacyPage() {
  return (
    <InfoPageShell
      title="Privacy Policy"
      summary="We collect only the information required to fulfill orders, secure your account, and power multi-vendor commerce."
      updatedAt="December 2026"
      sections={[
        {
          heading: 'Information We Collect',
          paragraphs: [
            'When you browse as a guest, we store an HTTP-only guest session identifier cookie to preserve your shopping cart across the marketplace and vendor storefronts. When you register or place an order, we store your name, email address, saved shipping addresses, and order history.',
          ],
        },
        {
          heading: 'Sharing With Fulfilling Vendors',
          paragraphs: [
            'When you place an order, only the shipping details and order items relevant to a specific vendor are shared with that vendor so they can pack, ship, and support your purchase.',
          ],
        },
        {
          heading: 'Security & Access Controls',
          paragraphs: [
            'Passwords are hashed with Argon2, authentication cookies are HTTP-only and cryptographically verified, and all vendor ERP data is strictly tenant-isolated.',
          ],
        },
      ]}
    />
  );
}
