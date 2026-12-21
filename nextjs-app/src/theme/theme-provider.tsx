'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ReactNode } from 'react';
import { allThemeValues, DEFAULT_THEME } from '@/theme/themes-config';

interface ThemeProviderProps {
  children: ReactNode;
}

/**
 * Root platform theme provider for the marketplace, auth, account, and ERP layouts.
 * Must be mounted once in the root layout (`src/app/layout.tsx`) so `next-themes`'s
 * inline `<script>` is never re-rendered during client-side route-group navigation
 * (which triggers a React 19 error). Vendor subdomains (`[vendorSlug]`) override
 * `data-theme` on their own server-rendered wrapper element.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="data-theme"
      themes={allThemeValues}
      defaultTheme={DEFAULT_THEME}
      enableSystem={false}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
