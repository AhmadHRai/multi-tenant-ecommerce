'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { ArrowRight, Search } from 'lucide-react';

import type { ErpNavGroup } from '@/features/erp/permissions';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';

export function ErpCommandPalette({
  open,
  onOpenChange,
  navGroups,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly navGroups: readonly ErpNavGroup[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  const navigate = (href: string) => {
    onOpenChange(false);
    setQuery('');
    router.push(href);
  };

  const trimmed = query.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-lg">
        <DialogTitle className="sr-only">ERP Command Palette</DialogTitle>
        <Command className="bg-popover text-popover-foreground">
          <div className="flex items-center border-b border-border px-3">
            <Search className="mr-2 size-4 shrink-0 text-muted-foreground" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Jump to module, order ID, or SKU..."
              className="flex h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          <Command.List className="max-h-80 overflow-y-auto p-2">
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
              No matching modules found.
            </Command.Empty>

            {trimmed ? (
              <Command.Group
                heading="Quick Lookup"
                className="mb-2 text-xs font-medium text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5"
              >
                <Command.Item
                  value={`search products ${trimmed}`}
                  onSelect={() =>
                    navigate(
                      `/dashboard/products?q=${encodeURIComponent(trimmed)}`
                    )
                  }
                  className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                >
                  <span>Search Products for &ldquo;{trimmed}&rdquo;</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Command.Item>
                <Command.Item
                  value={`search orders ${trimmed}`}
                  onSelect={() =>
                    navigate(
                      `/dashboard/orders?q=${encodeURIComponent(trimmed)}`
                    )
                  }
                  className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                >
                  <span>Search Orders for &ldquo;{trimmed}&rdquo;</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Command.Item>
                <Command.Item
                  value={`search sku ${trimmed}`}
                  onSelect={() =>
                    navigate(
                      `/dashboard/inventory?search=${encodeURIComponent(trimmed)}`
                    )
                  }
                  className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                >
                  <span>Search Inventory SKU &ldquo;{trimmed}&rdquo;</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Command.Item>
                <Command.Item
                  value={`search customers ${trimmed}`}
                  onSelect={() =>
                    navigate(
                      `/dashboard/customers?q=${encodeURIComponent(trimmed)}`
                    )
                  }
                  className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                >
                  <span>Search Customers for &ldquo;{trimmed}&rdquo;</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Command.Item>
              </Command.Group>
            ) : (
              <Command.Group
                heading="Quick Actions"
                className="mb-2 text-xs font-medium text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5"
              >
                <Command.Item
                  value="create new product catalog"
                  onSelect={() => navigate('/dashboard/products/create')}
                  className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                >
                  <span>Create New Product</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Command.Item>
                <Command.Item
                  value="create purchase order po replenish"
                  onSelect={() =>
                    navigate('/dashboard/inventory/purchase-orders?create=1')
                  }
                  className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                >
                  <span>Create Purchase Order</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Command.Item>
                <Command.Item
                  value="create stock transfer warehouse"
                  onSelect={() =>
                    navigate('/dashboard/inventory/transfers?create=1')
                  }
                  className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                >
                  <span>Create Stock Transfer</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Command.Item>
              </Command.Group>
            )}

            {navGroups.map((group) => (
              <Command.Group
                key={group.label}
                heading={group.label}
                className="mb-1 text-xs font-medium text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5"
              >
                {group.items.map((item) => (
                  <Command.Item
                    key={item.href}
                    value={`${group.label} ${item.title} ${item.href}`}
                    onSelect={() => navigate(item.href)}
                    className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
                  >
                    <span>{item.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.href}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ))}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
