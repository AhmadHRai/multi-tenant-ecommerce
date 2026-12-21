'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight, Grid2X2, ArrowRight } from 'lucide-react';

import type { CategoryNode } from '@/features/catalog/types';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { cn } from '@/shared/lib/utils';

export interface CategoryMegaMenuProps {
  readonly categories: readonly CategoryNode[];
}

export function CategoryMegaMenu({ categories }: CategoryMegaMenuProps) {
  const [open, setOpen] = useState(false);
  const [activeParentId, setActiveParentId] = useState<string | null>(
    categories[0]?.id ?? null
  );

  const activeCategory =
    categories.find((cat) => cat.id === activeParentId) ?? categories[0] ?? null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 font-medium text-foreground"
        >
          <Grid2X2 className="size-4 text-primary" />
          <span>Categories</span>
          <ChevronDown
            className={cn(
              'size-3.5 text-muted-foreground transition-transform duration-150',
              open && 'rotate-180'
            )}
          />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={10}
        className="w-[680px] max-w-[92vw] overflow-hidden rounded-2xl border border-border bg-popover p-0 text-popover-foreground shadow-lg"
      >
        {categories.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">
            No categories available yet.
          </div>
        ) : (
          <div className="grid grid-cols-[220px_1fr]">
            {/* Top-level parent categories */}
            <div className="border-r border-border bg-muted/40 p-2">
              <ul className="space-y-0.5">
                {categories.map((cat) => {
                  const isActive = activeCategory?.id === cat.id;
                  return (
                    <li key={cat.id}>
                      <button
                        type="button"
                        aria-current={isActive ? 'true' : undefined}
                        onMouseEnter={() => setActiveParentId(cat.id)}
                        onFocus={() => setActiveParentId(cat.id)}
                        onClick={() => setActiveParentId(cat.id)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
                          isActive
                            ? 'bg-card font-semibold text-primary'
                            : 'text-foreground hover:bg-card/70'
                        )}
                      >
                        <span className="truncate">{cat.name}</span>
                        {cat.children.length > 0 ? (
                          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 border-t border-border pt-2">
                <Link
                  href="/products"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-primary hover:bg-card"
                >
                  <span>Browse all products</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>

            {/* Active category + nested children */}
            <div className="flex flex-col justify-between p-5">
              {activeCategory ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <Link
                      href={`/category/${activeCategory.slug}`}
                      onClick={() => setOpen(false)}
                      className="text-base font-semibold tracking-tight text-foreground hover:text-primary"
                    >
                      {activeCategory.name}
                    </Link>
                    <Link
                      href={`/category/${activeCategory.slug}`}
                      onClick={() => setOpen(false)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      View all
                      <ArrowRight className="size-3" />
                    </Link>
                  </div>

                  {activeCategory.children.length > 0 ? (
                    <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                      {activeCategory.children.map((child) => (
                        <div key={child.id} className="space-y-1.5">
                          <Link
                            href={`/category/${child.slug}`}
                            onClick={() => setOpen(false)}
                            className="block text-sm font-medium text-foreground transition-colors hover:text-primary"
                          >
                            {child.name}
                          </Link>
                          {child.children.length > 0 ? (
                            <ul className="space-y-1">
                              {child.children.map((grandChild) => (
                                <li key={grandChild.id}>
                                  <Link
                                    href={`/category/${grandChild.slug}`}
                                    onClick={() => setOpen(false)}
                                    className="block text-xs text-muted-foreground transition-colors hover:text-foreground"
                                  >
                                    {grandChild.name}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Explore curated products in {activeCategory.name}.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
