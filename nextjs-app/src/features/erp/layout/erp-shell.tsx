'use client';

import { useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Check,
  ChevronsUpDown,
  ClipboardList,
  ExternalLink,
  History,
  LayoutDashboard,
  Menu,
  Package,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Search,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Store,
  Tag,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react';
import { toast } from 'sonner';

import { switchActiveVendorAction } from '@/features/erp/vendor.actions';
import { ErpCommandPalette } from '@/features/erp/layout/erp-command-palette';
import {
  ErpPreferencesProvider,
  useErpPreferences,
} from '@/features/erp/layout/erp-preferences-context';
import { ErpSettingsDrawer } from '@/features/erp/layout/erp-settings-drawer';
import {
  filterNavGroupsByPermissions,
  type ErpNavItem,
} from '@/features/erp/permissions';
import type { VendorMembership } from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { Sheet, SheetContent, SheetTitle } from '@/shared/ui/sheet';
import { cn } from '@/shared/lib/utils';

const NAV_ICONS: Record<ErpNavItem['icon'], typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  analytics: BarChart3,
  orders: ShoppingCart,
  inventory: Boxes,
  movements: History,
  warehouses: Warehouse,
  suppliers: Truck,
  'purchase-orders': ClipboardList,
  transfers: ArrowLeftRight,
  products: Package,
  customers: Users,
  coupons: Tag,
  reviews: Star,
  storefront: Palette,
  team: Users,
  audit: ScrollText,
  settings: Settings,
};

interface ErpShellProps {
  readonly activeMembership: VendorMembership;
  readonly activeMemberships: readonly VendorMembership[];
  readonly userEmail: string;
  readonly userName?: string | null;
  readonly children: ReactNode;
}

function ErpShellInner({
  activeMembership,
  activeMemberships,
  userEmail,
  userName,
  children,
}: ErpShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { density, sidebarCollapsed, toggleSidebar } = useErpPreferences();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [isSwitching, startSwitch] = useTransition();

  const permissions = activeMembership.role?.permissions ?? [];
  const navGroups = filterNavGroupsByPermissions(permissions);

  const handleSwitchVendor = (vendorId: string) => {
    if (vendorId === activeMembership.vendor.id) return;
    startSwitch(async () => {
      const res = await switchActiveVendorAction(vendorId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Switched active store');
      router.refresh();
    });
  };

  const isActiveLink = (item: ErpNavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const renderSidebarContent = (compact: boolean) => (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Multi-Vendor Switcher */}
      <div className="border-b border-sidebar-border p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={isSwitching}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg border border-sidebar-border bg-background/60 p-2 text-left transition-colors hover:bg-sidebar-accent',
                compact && 'justify-center px-1.5'
              )}
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
                {activeMembership.vendor.name.slice(0, 2).toUpperCase()}
              </div>
              {!compact ? (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {activeMembership.vendor.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {activeMembership.role?.name ?? 'Member'}
                    </p>
                  </div>
                  <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                </>
              ) : null}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Switch Store ({activeMemberships.length})
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {activeMemberships.map((membership) => {
              const selected =
                membership.vendor.id === activeMembership.vendor.id;
              return (
                <DropdownMenuItem
                  key={membership.id}
                  onSelect={() => handleSwitchVendor(membership.vendor.id)}
                  className="flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {membership.vendor.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {membership.role?.name ?? 'Member'} · /
                      {membership.vendor.slug}
                    </p>
                  </div>
                  {selected ? (
                    <Check className="size-4 shrink-0 text-primary" />
                  ) : null}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/account/become-vendor" className="gap-2">
                <Store className="size-4" />
                Apply for Another Store
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Navigation Groups */}
      <ScrollArea className="flex-1 px-2.5 py-3">
        <nav className="space-y-5" aria-label="Merchant ERP Navigation">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!compact ? (
                <p className="px-2.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {group.label}
                </p>
              ) : null}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = NAV_ICONS[item.icon];
                  const active = isActiveLink(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={compact ? item.title : undefined}
                      className={cn(
                        'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                          : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                        compact && 'justify-center px-2'
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      {!compact ? (
                        <span className="truncate">{item.title}</span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Footer Links */}
      <div className="border-t border-sidebar-border p-3">
        <Link
          href={`/${activeMembership.vendor.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground',
            compact && 'justify-center px-2'
          )}
        >
          <ExternalLink className="size-3.5 shrink-0" />
          {!compact ? <span>View Live Storefront</span> : null}
        </Link>
      </div>
    </div>
  );

  return (
    <div
      data-density={density}
      className="flex min-h-screen bg-background text-foreground print:block print:bg-white"
    >
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-sidebar-border transition-[width] duration-200 lg:block print:hidden',
          sidebarCollapsed ? 'w-16' : 'w-64'
        )}
      >
        <div className="sticky top-0 h-screen">
          {renderSidebarContent(sidebarCollapsed)}
        </div>
      </aside>

      {/* Mobile Sidebar Sheet */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <SheetTitle className="sr-only">ERP Navigation</SheetTitle>
          {renderSidebarContent(false)}
        </SheetContent>
      </Sheet>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:px-6 print:hidden">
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
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden lg:inline-flex"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </Button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-9 items-center gap-2 rounded-md border border-border bg-muted/40 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted sm:w-64"
            >
              <Search className="size-3.5 shrink-0" />
              <span className="flex-1 truncate text-left">
                Quick jump or search...
              </span>
              <kbd className="hidden rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-block">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSettingsOpen(true)}
              aria-label="Workspace settings"
            >
              <SlidersHorizontal className="size-4" />
            </Button>

            <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/">Marketplace</Link>
            </Button>

            <div className="hidden items-center gap-2 border-l border-border pl-3 md:flex">
              <div className="text-right">
                <p className="text-xs font-medium text-foreground">
                  {userName || userEmail}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {activeMembership.role?.name ?? 'Merchant'}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main key={activeMembership.vendor.id} className="flex-1 p-4 lg:p-6 print:p-0">
          {children}
        </main>
      </div>

      <ErpSettingsDrawer open={settingsOpen} onOpenChange={setSettingsOpen} />
      <ErpCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        navGroups={navGroups}
      />
    </div>
  );
}

export function ErpShell(props: ErpShellProps) {
  return (
    <ErpPreferencesProvider>
      <ErpShellInner {...props} />
    </ErpPreferencesProvider>
  );
}
