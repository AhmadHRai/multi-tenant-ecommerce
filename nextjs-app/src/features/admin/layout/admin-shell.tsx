'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FolderTree,
  LayoutDashboard,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  ShieldCheck,
  Star,
  Store,
  Users,
  ArrowLeft,
} from 'lucide-react';

import {
  filterAdminNavByRole,
  formatPlatformRoleLabel,
  type AdminNavItem,
} from '@/features/admin/permissions';
import type { PlatformRole } from '@/shared/auth/session';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { Sheet, SheetContent, SheetTitle } from '@/shared/ui/sheet';
import { cn } from '@/shared/lib/utils';

const ADMIN_ICONS: Record<AdminNavItem['icon'], typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  vendors: Store,
  products: Package,
  users: Users,
  categories: FolderTree,
  reviews: Star,
  audit: ScrollText,
};

interface AdminShellProps {
  readonly role: PlatformRole;
  readonly userEmail: string;
  readonly userName?: string | null;
  readonly children: ReactNode;
}

export function AdminShell({
  role,
  userEmail,
  userName,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = useMemo(() => filterAdminNavByRole(role), [role]);

  const isActive = (item: AdminNavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const renderNav = (compact: boolean) => (
    <nav className="flex flex-col gap-1 px-2 py-3" aria-label="Platform Admin Navigation">
      {navItems.map((item) => {
        const Icon = ADMIN_ICONS[item.icon];
        const active = isActive(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            onClick={() => setMobileOpen(false)}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              compact && 'justify-center px-2'
            )}
            title={compact ? item.label : undefined}
          >
            <Icon className="size-4 shrink-0" />
            {!compact ? <span className="truncate">{item.label}</span> : null}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-border bg-card transition-all duration-200 lg:flex',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-border px-3">
          {!collapsed ? (
            <Link href="/admin" className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="size-5 text-primary" />
              <span className="truncate">Platform Admin</span>
            </Link>
          ) : (
            <ShieldCheck className="mx-auto size-5 text-primary" />
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(collapsed && 'hidden')}
          >
            <PanelLeftClose className="size-4" />
          </Button>
        </div>

        <ScrollArea className="flex-1">{renderNav(collapsed)}</ScrollArea>

        <div className="border-t border-border p-3">
          {collapsed ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="mx-auto flex"
            >
              <PanelLeftOpen className="size-4" />
            </Button>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-foreground">
                  {userName || userEmail}
                </span>
                <Badge variant="secondary" className="shrink-0 text-[10px]">
                  {formatPlatformRoleLabel(role)}
                </Badge>
              </div>
              <Button variant="outline" size="sm" asChild className="w-full">
                <Link href="/">
                  <ArrowLeft className="mr-1.5 size-3.5" />
                  Back to Marketplace
                </Link>
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <SheetTitle className="flex h-14 items-center gap-2 border-b border-border px-4 font-semibold">
            <ShieldCheck className="size-5 text-primary" />
            Platform Admin
          </SheetTitle>
          <ScrollArea className="h-[calc(100vh-3.5rem)]">
            {renderNav(false)}
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-border bg-card/80 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="size-5" />
            </Button>
            <span className="text-sm font-medium text-muted-foreground">
              MTEcom v2 Administration
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/dashboard">Merchant ERP</Link>
            </Button>
            <Badge variant="outline">{formatPlatformRoleLabel(role)}</Badge>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {userEmail}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
