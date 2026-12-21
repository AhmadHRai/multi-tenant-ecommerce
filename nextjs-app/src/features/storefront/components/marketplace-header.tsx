'use client';

import {
  useState,
  useSyncExternalStore,
  useTransition,
  type FormEvent,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  Bell,
  GitCompareArrows,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Shield,
  ShoppingBag,
  Store,
  Sun,
  User,
  ChevronRight,
} from 'lucide-react';

import { logoutAction } from '@/features/auth/actions';
import { useCart } from '@/features/cart/cart-context';
import { useCompare } from '@/features/catalog/context/compare-context';
import { useWishlist } from '@/features/catalog/context/wishlist-context';
import type { CategoryNode } from '@/features/catalog/types';
import { CategoryMegaMenu } from '@/features/storefront/components/category-mega-menu';
import type { SessionUser } from '@/shared/auth/session';
import { Avatar, AvatarFallback } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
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

export interface MarketplaceHeaderProps {
  readonly categories: readonly CategoryNode[];
  readonly user: SessionUser | null;
  readonly hasVendorAccess: boolean;
  readonly unreadNotifications: number;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function MarketplaceHeader({
  categories,
  user,
  hasVendorAccess,
  unreadNotifications,
}: MarketplaceHeaderProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { itemCount, openDrawer } = useCart();
  const { count: wishlistCount } = useWishlist();
  const { count: compareCount } = useCompare();

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [isLoggingOut, startLogout] = useTransition();

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const isDark = mounted && (theme ?? 'default-light').endsWith('-dark');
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
      router.push(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/products');
    }
  }

  function handleToggleTheme() {
    const current = theme ?? 'default-light';
    if (current.endsWith('-dark')) {
      setTheme(current.replace(/-dark$/, '-light'));
    } else if (current.endsWith('-light')) {
      setTheme(current.replace(/-light$/, '-dark'));
    } else {
      setTheme('default-dark');
    }
  }

  function handleLogout() {
    setAccountOpen(false);
    startLogout(() => {
      void logoutAction();
    });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile menu + Brand + Desktop Nav */}
        <div className="flex items-center gap-2 lg:gap-5">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-80 flex-col p-0">
              <SheetHeader className="border-b border-border px-5 py-4 text-left">
                <SheetTitle className="flex items-center gap-2.5 text-base font-bold">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <Store className="size-4" />
                  </span>
                  MTEcom
                </SheetTitle>
              </SheetHeader>

              <div className="border-b border-border p-4">
                <form onSubmit={handleSearchSubmit} className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products..."
                    className="pl-9"
                  />
                </form>
              </div>

              <ScrollArea className="flex-1 px-4 py-3">
                <nav className="space-y-5" aria-label="Mobile navigation">
                  <div className="space-y-1">
                    <Link
                      href="/products"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                    >
                      <span>All Products</span>
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </Link>
                    <Link
                      href="/wishlist"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                    >
                      <span>Wishlist</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {wishlistCount}
                      </span>
                    </Link>
                    <Link
                      href="/compare"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                    >
                      <span>Compare</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {compareCount}
                      </span>
                    </Link>
                  </div>

                  {categories.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="px-3 text-xs font-semibold text-muted-foreground">
                        Categories
                      </p>
                      {categories.map((cat) => (
                        <div key={cat.id} className="space-y-0.5">
                          <Link
                            href={`/category/${cat.slug}`}
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                          >
                            <span>{cat.name}</span>
                            <ChevronRight className="size-4 text-muted-foreground" />
                          </Link>
                          {cat.children.length > 0 ? (
                            <div className="ml-4 border-l border-border pl-2">
                              {cat.children.map((child) => (
                                <Link
                                  key={child.id}
                                  href={`/category/${child.slug}`}
                                  onClick={() => setMobileMenuOpen(false)}
                                  className="block rounded-md px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                  {child.name}
                                </Link>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </nav>
              </ScrollArea>
            </SheetContent>
          </Sheet>

          <Link
            href="/"
            className="flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-90"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Store className="size-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">MTEcom</span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            <CategoryMegaMenu categories={categories} />
            <Button asChild variant="ghost" size="sm" className="font-medium">
              <Link href="/products">Shop</Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="font-medium">
              <Link href="/products?sort=rating">Top Rated</Link>
            </Button>
          </nav>
        </div>

        {/* Center: Live Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden max-w-md flex-1 md:block"
          role="search"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, brands, or SKUs..."
              aria-label="Search marketplace products"
              className="h-9 w-full rounded-full border-border bg-muted/50 pl-9 pr-4 text-sm focus-visible:bg-background"
            />
          </div>
        </form>

        {/* Right: Utility Icons + Account */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleToggleTheme}
            aria-label={
              mounted
                ? isDark
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
                : 'Toggle color theme'
            }
            className="size-9"
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>

          <Button
            asChild
            variant="ghost"
            size="icon"
            className="relative hidden size-9 sm:inline-flex"
            aria-label={`Compare products (${compareCount})`}
          >
            <Link href="/compare">
              <GitCompareArrows className="size-4" />
              {compareCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground tabular-nums">
                  {compareCount}
                </span>
              ) : null}
            </Link>
          </Button>

          <Button
            asChild
            variant="ghost"
            size="icon"
            className="relative hidden size-9 sm:inline-flex"
            aria-label={`Wishlist (${wishlistCount})`}
          >
            <Link href="/wishlist">
              <Heart className="size-4" />
              {wishlistCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground tabular-nums">
                  {wishlistCount}
                </span>
              ) : null}
            </Link>
          </Button>

          {user ? (
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="relative size-9"
              aria-label={`Notifications (${unreadNotifications} unread)`}
            >
              <Link href="/account/notifications">
                <Bell className="size-4" />
                {unreadNotifications > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground tabular-nums">
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </span>
                ) : null}
              </Link>
            </Button>
          ) : null}

          <Button
            variant="ghost"
            size="icon"
            onClick={openDrawer}
            className="relative size-9"
            aria-label={`Open shopping cart (${itemCount} items)`}
          >
            <ShoppingBag className="size-4" />
            {itemCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground tabular-nums">
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            ) : null}
          </Button>

          {user ? (
            <Popover open={accountOpen} onOpenChange={setAccountOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-1 gap-2 rounded-full pl-1 pr-2.5"
                  aria-label="Account menu"
                >
                  <Avatar className="size-7">
                    <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                      {getInitials(user.name, user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-24 truncate text-sm font-medium xl:inline">
                    {user.name || 'Account'}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                sideOffset={8}
                className="w-60 rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-md"
              >
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user.name || 'Member'}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                </div>
                <Separator className="my-1.5" />
                <div className="space-y-0.5">
                  <Link
                    href="/account"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                  >
                    <User className="size-4 text-muted-foreground" />
                    <span>Buyer Account</span>
                  </Link>
                  {hasVendorAccess ? (
                    <Link
                      href="/dashboard"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                    >
                      <LayoutDashboard className="size-4 text-muted-foreground" />
                      <span>Vendor Dashboard</span>
                    </Link>
                  ) : null}
                  {isPlatformStaff ? (
                    <Link
                      href="/admin"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                    >
                      <Shield className="size-4 text-muted-foreground" />
                      <span>Platform Admin</span>
                    </Link>
                  ) : null}
                </div>
                <Separator className="my-1.5" />
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                >
                  <LogOut className="size-4" />
                  <span>{isLoggingOut ? 'Signing out...' : 'Sign out'}</span>
                </button>
              </PopoverContent>
            </Popover>
          ) : (
            <Button asChild size="sm" className="ml-1 rounded-full px-4">
              <Link href="/login">Sign in</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
