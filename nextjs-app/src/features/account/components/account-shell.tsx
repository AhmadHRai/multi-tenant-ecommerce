'use client';

import { useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  Heart,
  LogOut,
  MapPin,
  Package,
  Star,
  Store,
  User,
} from 'lucide-react';

import { logoutAction } from '@/features/auth/actions';
import type { SessionUser } from '@/shared/auth/session';
import { cn } from '@/shared/lib/utils';
import { Avatar, AvatarFallback } from '@/shared/ui/avatar';
import { Badge } from '@/shared/ui/badge';
import { Separator } from '@/shared/ui/separator';

export interface AccountShellProps {
  readonly user: SessionUser;
  readonly unreadNotifications: number;
  readonly children: ReactNode;
}

interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: typeof User;
  readonly exact?: boolean;
  readonly badge?: number;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AccountShell({
  user,
  unreadNotifications,
  children,
}: AccountShellProps) {
  const pathname = usePathname();
  const [isLoggingOut, startLogout] = useTransition();

  const navItems: readonly NavItem[] = [
    { href: '/account', label: 'Profile', icon: User, exact: true },
    { href: '/account/orders', label: 'Orders', icon: Package },
    { href: '/account/addresses', label: 'Addresses', icon: MapPin },
    { href: '/account/wishlist', label: 'Wishlist', icon: Heart },
    { href: '/account/reviews', label: 'Reviews', icon: Star },
    {
      href: '/account/notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications,
    },
    { href: '/account/become-vendor', label: 'Become a Vendor', icon: Store },
  ];

  function isActive(item: NavItem): boolean {
    if (item.exact) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  function handleLogout() {
    startLogout(() => {
      void logoutAction();
    });
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      {/* Mobile Horizontal Nav */}
      <div className="mb-6 lg:hidden">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="size-10">
              <AvatarFallback className="bg-primary/15 text-sm font-semibold text-primary">
                {getInitials(user.name, user.email)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {user.name || 'Buyer Account'}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
          >
            <LogOut className="size-3.5" />
            <span>{isLoggingOut ? 'Signing out...' : 'Logout'}</span>
          </button>
        </div>

        <nav
          aria-label="Account navigation"
          className="flex gap-1.5 overflow-x-auto pb-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-muted'
                )}
              >
                <Icon className="size-3.5" />
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={cn(
                      'ml-0.5 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums',
                      active
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-destructive text-destructive-foreground'
                    )}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 lg:sticky lg:top-24 lg:block">
          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center gap-3 px-2 py-1.5">
              <Avatar className="size-10 shrink-0">
                <AvatarFallback className="bg-primary/15 text-sm font-semibold text-primary">
                  {getInitials(user.name, user.email)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {user.name || 'Buyer Account'}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {user.email}
                </p>
              </div>
            </div>

            <Separator className="my-3" />

            <nav aria-label="Account sidebar" className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground hover:bg-muted'
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <Badge
                        variant={active ? 'secondary' : 'destructive'}
                        className="h-5 min-w-5 justify-center px-1.5 text-[10px] tabular-nums"
                      >
                        {item.badge > 99 ? '99+' : item.badge}
                      </Badge>
                    ) : null}
                  </Link>
                );
              })}
            </nav>

            <Separator className="my-3" />

            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
            >
              <LogOut className="size-4 shrink-0" />
              <span>{isLoggingOut ? 'Signing out...' : 'Logout'}</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
