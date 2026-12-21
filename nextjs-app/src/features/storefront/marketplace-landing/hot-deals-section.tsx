import Link from 'next/link';
import { ArrowRight, Flame } from 'lucide-react';

import { ProductCard } from '@/features/catalog/components/product-card';
import type { ProductItem } from '@/features/catalog/types';
import { getProductTotalStock, hasRealDiscount } from '@/features/catalog/utils';

export interface HotDealsSectionProps {
  readonly products: readonly ProductItem[];
}

/**
 * Displays ONLY products with a genuine `compareAtPrice > price` variant discount.
 * Never fabricates discounts or shows non-discounted items here.
 */
export function HotDealsSection({ products }: HotDealsSectionProps) {
  const discountedProducts = products
    .filter((p) => getProductTotalStock(p) > 0 && hasRealDiscount(p))
    .slice(0, 8);
  if (discountedProducts.length === 0) return null;

  return (
    <section className="border-y border-border bg-muted/30 py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
              <Flame className="size-5" />
            </span>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Hot Deals
              </h2>
              <p className="text-sm text-muted-foreground">
                Verified markdowns directly from merchant price lists.
              </p>
            </div>
          </div>

          <Link
            href="/products?sort=price_asc"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            <span>See all offers</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {discountedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
