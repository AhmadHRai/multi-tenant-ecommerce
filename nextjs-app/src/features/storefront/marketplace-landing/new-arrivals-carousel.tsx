'use client';

import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

import { ProductCard } from '@/features/catalog/components/product-card';
import type { ProductItem } from '@/features/catalog/types';
import { Button } from '@/shared/ui/button';

export interface NewArrivalsCarouselProps {
  readonly products: readonly ProductItem[];
}

export function NewArrivalsCarousel({ products }: NewArrivalsCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    slidesToScroll: 1,
    containScroll: 'trimSnaps',
  });

  if (products.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            New Arrivals
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Freshly published inventory across our merchant network.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/products?sort=newest"
            className="mr-2 text-sm font-medium text-primary hover:underline"
          >
            View all
          </Link>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => emblaApi?.scrollPrev()}
            aria-label="Scroll new arrivals left"
            className="size-9 rounded-full"
          >
            <ArrowLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => emblaApi?.scrollNext()}
            aria-label="Scroll new arrivals right"
            className="size-9 rounded-full"
          >
            <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>

      <div className="overflow-hidden" ref={emblaRef}>
        <div className="-ml-5 flex">
          {products.slice(0, 12).map((product) => (
            <div
              key={product.id}
              className="min-w-0 flex-[0_0_82%] pl-5 sm:flex-[0_0_48%] lg:flex-[0_0_25%]"
            >
              <ProductCard product={product} className="h-full" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
