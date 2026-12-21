import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, Clock, ShieldCheck } from 'lucide-react';

import { InfoPageShell } from '@/features/storefront/components/info-page-shell';
import { Button } from '@/shared/ui/button';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Get in touch with MTEcom buyer support or merchant onboarding.',
};

export default function ContactPage() {
  return (
    <InfoPageShell
      title="Contact Us"
      summary="Questions about an order, a vendor storefront, or opening your own store on MTEcom? Reach our team directly."
      sections={[
        {
          heading: 'Buyer Support',
          paragraphs: [
            'For order status, tracking numbers, or return requests, sign in to your Buyer Account and open the specific order. Each vendor fulfills their own shipments and responds directly to return requests.',
            'If a vendor has not responded within 2 business days, our platform support team steps in to resolve the issue.',
          ],
        },
        {
          heading: 'Merchant Onboarding & ERP Support',
          paragraphs: [
            'Independent brands and multi-warehouse retailers can apply directly from their account. Approved vendors receive a custom subdomain storefront, theme controls, and full inventory/purchasing ERP tools.',
          ],
        },
      ]}
      extra={
        <div className="grid gap-4 border-t border-border pt-8 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-5 space-y-2">
            <Mail className="size-5 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Email</h3>
            <p className="text-sm text-muted-foreground">support@mtecom.local</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 space-y-2">
            <Clock className="size-5 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Response Hours</h3>
            <p className="text-sm text-muted-foreground">Mon–Fri, 9:00 AM – 6:00 PM UTC</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 space-y-2">
            <ShieldCheck className="size-5 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Order Help</h3>
            <Button asChild variant="outline" size="sm" className="mt-1">
              <Link href="/account">Go to Account</Link>
            </Button>
          </div>
        </div>
      }
    />
  );
}
