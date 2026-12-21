import Link from 'next/link';
import { ArrowRight, Layers } from 'lucide-react';

import type { CategoryNode } from '@/features/catalog/types';

export interface CategoryStripProps {
  readonly categories: readonly CategoryNode[];
}

export function CategoryStrip({ categories }: CategoryStripProps) {
  if (categories.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Shop by Category
        </h2>
        <Link
          href="/products"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <span>All categories</span>
          <ArrowRight className="size-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {categories.slice(0, 12).map((category) => (
          <Link
            key={category.id}
            href={`/category/${category.slug}`}
            className="group flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/40"
          >
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-105">
              <Layers className="size-5" />
            </div>
            <div className="space-y-0.5">
              <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                {category.name}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {category.children.length > 0
                  ? `${category.children.length} subcategories`
                  : 'Explore items'}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
