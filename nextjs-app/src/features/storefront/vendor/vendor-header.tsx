'use client';

import { useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Shield,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react';

import { logoutAction } from '@/features/auth/actions';
import { useCart } from '@/features/cart/cart-context';
import type { VendorHeaderCategory } from '@/features/storefront/vendor/types';
import {
  buildVendorHref,
  getMainMarketplaceUrl,
  getVendorMonogram,
} from '@/features/storefront/vendor/utils';
import type { SessionUser } from '@/shared/auth/session';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Avatar, AvatarFallback } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Input } from '@/shared/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { Separator } from '@/shared/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shared/ui/sheet';

export interface VendorHeaderProps {
  readonly vendorName: string;
  readonly vendorLogoUrl: string | null;
  readonly categories: readonly VendorHeaderCategory[];
  readonly user: SessionUser | null;
  readonly hasVendorAccess: boolean;
  readonly basePath?: string;
}

function getUserInitials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function VendorHeader({
  vendorName,
  vendorLogoUrl,
  categories,
  user,
  hasVendorAccess,
  basePath = '',
}: VendorHeaderProps) {
  const router = useRouter();
  const { itemCount, openDrawer } = useCart();

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [isLoggingOut, startLogout] = useTransition();

  const logoSrc = resolveMediaUrl(vendorLogoUrl);
  const monogram = getVendorMonogram(vendorName);
  const marketplaceUrl = getMainMarketplaceUrl();

  const isPlatformStaff =
    user !== null &&
    (user.platformRole === 'platform_admin' ||
      user.platformRole === 'platform_ops' ||
      user.platformRole === 'platform_support');

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    setMobileMenuOpen(false);
    if (trimmed.length > 0) {
      router.push(
        buildVendorHref(basePath, `/products?q=${encodeURIComponent(trimmed)}`)
      );
    } else {
      router.push(buildVendorHref(basePath, '/products'));
    }
  }

  function handleLogout() {
    setAccountOpen(false);
    startLogout(() => {
      void logoutAction();
    });
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile trigger + Store Identity */}
        <div className="flex items-center gap-3">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open store navigation"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 bg-background text-foreground p-0">
              <SheetHeader className="border-b border-border px-5 py-4 text-left">
                <SheetTitle className="flex items-center gap-2.5 text-foreground">
                  {logoSrc ? (
                    <img
                      src={logoSrc}
                      alt={vendorName}
                      className="size-8 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                      {monogram}
                    </span>
                  )}
                  <span className="truncate">{vendorName}</span>
                </SheetTitle>
              </SheetHeader>

              <div className="p-4">
                <form onSubmit={handleSearchSubmit} className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${vendorName}...`}
                    className="pl-9"
                    aria-label={`Search products in ${vendorName}`}
                  />
                </form>
              </div>

              <ScrollArea className="h-[calc(100vh-9.5rem)] px-4 pb-6">
                <nav className="flex flex-col gap-1" aria-label="Mobile store navigation">
                  <Link
                    href={buildVendorHref(basePath, '/')}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    Home
                  </Link>
                  <Link
                    href={buildVendorHref(basePath, '/products')}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    All Products
                  </Link>
                  <Link
                    href={buildVendorHref(basePath, '/policies')}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    Policies
                  </Link>

                  {categories.length > 0 ? (
                    <>
                      <Separator className="my-3" />
                      <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Categories
                      </p>
                      {categories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={buildVendorHref(
                            basePath,
                            `/category/${cat.slug}`
                          )}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                          <span className="truncate">{cat.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {cat.count}
                          </span>
                        </Link>
                      ))}
                    </>
                  ) : null}

                  <Separator className="my-3" />
                  {!user ? (
                    <a
                      href={`${marketplaceUrl}/login`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-lg px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      Sign in
                    </a>
                  ) : null}
                  <a
                    href={marketplaceUrl}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    <span>Main Marketplace</span>
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                </nav>
              </ScrollArea>
            </SheetContent>
          </Sheet>

          <Link
            href={buildVendorHref(basePath, '/')}
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={vendorName}
                className="size-9 rounded-xl border border-border object-cover"
              />
            ) : (
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-xs">
                {monogram}
              </span>
            )}
            <span className="max-w-[160px] truncate text-base font-bold tracking-tight text-foreground sm:max-w-[220px] sm:text-lg">
              {vendorName}
            </span>
          </Link>
        </div>

        {/* Center: Desktop Nav Links */}
        <nav
          className="hidden items-center gap-1 lg:flex"
          aria-label="Store navigation"
        >
          <Link
            href={buildVendorHref(basePath, '/')}
            className="rounded-lg px-3 py-2 text-sm font-medium text-foreground/90 transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Home
          </Link>
          <Link
            href={buildVendorHref(basePath, '/products')}
            className="rounded-lg px-3 py-2 text-sm font-medium text-foreground/90 transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            All Products
          </Link>

          {categories.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1 text-sm font-medium text-foreground/90"
                >
                  Categories
                  <ChevronDown className="size-4 opacity-70" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {categories.map((cat) => (
                  <DropdownMenuItem key={cat.id} asChild>
                    <Link
                      href={buildVendorHref(basePath, `/category/${cat.slug}`)}
                      className="flex w-full items-center justify-between"
                    >
                      <span className="truncate">{cat.name}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        {cat.count}
                      </span>
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          <Link
            href={buildVendorHref(basePath, '/policies')}
            className="rounded-lg px-3 py-2 text-sm font-medium text-foreground/90 transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Policies
          </Link>
        </nav>

        {/* Right: Scoped Search + Marketplace Link + Cart + Account */}
        <div className="flex items-center gap-2">
          <form
            onSubmit={handleSearchSubmit}
            className="relative hidden md:block md:w-48 xl:w-64"
          >
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search store..."
              className="h-9 rounded-full bg-muted/60 pl-9 pr-3 text-sm"
              aria-label={`Search products in ${vendorName}`}
            />
          </form>

          <a
            href={marketplaceUrl}
            className="hidden items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground xl:inline-flex"
          >
            <Store className="size-3.5" aria-hidden="true" />
            Main Marketplace
          </a>

          {/* Shared Cart Drawer trigger */}
          <Button
            variant="ghost"
            size="icon"
            onClick={openDrawer}
            className="relative"
            aria-label={`Open cart (${itemCount} items)`}
          >
            <ShoppingBag className="size-5" />
            {itemCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-5 text-primary-foreground">
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            ) : null}
          </Button>

          {/* Account popover */}
          {user ? (
            <Popover open={accountOpen} onOpenChange={setAccountOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full"
                  aria-label="Account menu"
                >
                  <Avatar className="size-8 border border-border">
                    <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                      {getUserInitials(user.name, user.email)}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-60 p-2">
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user.name || 'Account'}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                </div>
                <Separator className="my-1" />
                <div className="flex flex-col gap-0.5">
                  <a
                    href={`${marketplaceUrl}/account`}
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    <User className="size-4 text-muted-foreground" />
                    Buyer Account
                  </a>
                  {hasVendorAccess ? (
                    <a
                      href={`${marketplaceUrl}/dashboard`}
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <LayoutDashboard className="size-4 text-muted-foreground" />
                      Vendor Dashboard
                    </a>
                  ) : null}
                  {isPlatformStaff ? (
                    <a
                      href={`${marketplaceUrl}/admin`}
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <Shield className="size-4 text-muted-foreground" />
                      Platform Admin
                    </a>
                  ) : null}
                </div>
                <Separator className="my-1" />
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                >
                  <LogOut className="size-4" />
                  {isLoggingOut ? 'Signing out...' : 'Sign out'}
                </button>
              </PopoverContent>
            </Popover>
          ) : (
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <a href={`${marketplaceUrl}/login`}>Sign in</a>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
