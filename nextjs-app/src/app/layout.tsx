import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

import { Toaster } from '@/shared/ui/sonner';
import { ThemeProvider } from '@/theme/theme-provider';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'MTEcom — Multi-Vendor Marketplace & Merchant ERP',
    template: '%s | MTEcom',
  },
  description:
    'Multi-tenant e-commerce marketplace paired with a full multi-warehouse Merchant ERP.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider>
          <NuqsAdapter>{children}</NuqsAdapter>
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
