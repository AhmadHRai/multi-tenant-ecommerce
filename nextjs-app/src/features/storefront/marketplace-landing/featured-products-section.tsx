import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { ProductCard } from '@/features/catalog/components/product-card';
import type { ProductItem } from '@/features/catalog/types';
import { getProductTotalStock } from '@/features/catalog/utils';

export interface FeaturedProductsSectionProps {
  readonly products: readonly ProductItem[];
}

export function FeaturedProductsSection({
  products,
}: FeaturedProductsSectionProps) {
  const inStockFeatured = products.filter((p) => getProductTotalStock(p) > 0);
  if (inStockFeatured.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Featured &amp; Top Rated
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Highest-rated products backed by verified buyer reviews.
          </p>
        </div>

        <Link
          href="/products?sort=rating"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <span>View top rated</span>
          <ArrowRight className="size-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {inStockFeatured.slice(0, 8).map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
