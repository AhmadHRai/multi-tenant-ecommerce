import type { ReactNode } from 'react';
import Link from 'next/link';
import { ShieldCheck, Store, ShoppingBag, Layers } from 'lucide-react';

interface AuthSplitShellProps {
  readonly heading: string;
  readonly subheading: string;
  readonly children: ReactNode;
  readonly footer: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: Store,
    title: 'Multi-Vendor Storefronts',
    description: 'Shop curated independent brands with one unified account.',
  },
  {
    icon: ShoppingBag,
    title: 'Single Unified Cart',
    description: 'Combine items across multiple stores into one seamless checkout.',
  },
  {
    icon: Layers,
    title: 'Merchant ERP Built-In',
    description: 'Manage inventory, warehouses, fulfillment, and analytics in one place.',
  },
] as const;

export function AuthSplitShell({
  heading,
  subheading,
  children,
  footer,
}: AuthSplitShellProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-background text-foreground lg:grid-cols-12">
      {/* Left Brand / Editorial Panel (Zone UI Split-Auth Aesthetic) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-primary p-10 text-primary-foreground lg:col-span-5 lg:flex xl:col-span-6 xl:p-14">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,var(--accent)_0%,transparent_45%),radial-gradient(circle_at_80%_80%,var(--secondary)_0%,transparent_45%)] opacity-15" />

        <div className="relative z-10 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight"
          >
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary-foreground text-primary">
              <Store className="size-5" />
            </span>
            <span>MTEcom</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-medium">
            <ShieldCheck className="size-3.5" />
            Unified Commerce
          </span>
        </div>

        <div className="relative z-10 my-auto max-w-lg space-y-8 py-12">
          <div className="space-y-3">
            <h2 className="text-3xl font-bold tracking-tight xl:text-4xl">
              Discover independent stores &amp; run your business at scale.
            </h2>
            <p className="text-sm leading-relaxed text-primary-foreground/80 xl:text-base">
              One identity connects your buyer orders, wishlists, and unified
              cart with full multi-warehouse merchant operations.
            </p>
          </div>

          <ul className="space-y-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-primary-foreground/15 bg-primary-foreground/5 p-4 backdrop-blur-xs"
                >
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15">
                    <Icon className="size-4" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs leading-relaxed text-primary-foreground/75">
                      {item.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-primary-foreground/65">
          &copy; {new Date().getFullYear()} MTEcom Marketplace &amp; Merchant ERP.
        </p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:col-span-7 xl:col-span-6">
        <div className="mx-auto w-full max-w-md space-y-8">
          <div className="flex items-center justify-between lg:hidden">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-base font-bold text-foreground"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Store className="size-4" />
              </span>
              <span>MTEcom</span>
            </Link>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {heading}
            </h1>
            <p className="text-sm text-muted-foreground">{subheading}</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
            {children}
          </div>

          <div className="text-center text-sm text-muted-foreground">
            {footer}
          </div>
        </div>
      </main>
    </div>
  );
}
