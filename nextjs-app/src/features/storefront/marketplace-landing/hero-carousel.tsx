'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Package, ShoppingBag, Store } from 'lucide-react';

import type { ProductItem } from '@/features/catalog/types';
import {
  getPrimaryVariant,
  getProductPricingSummary,
  getProductPrimaryImage,
} from '@/features/catalog/utils';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { PriceDisplay } from '@/shared/ui/price-display';

export interface HeroCarouselProps {
  readonly spotlightProducts: readonly ProductItem[];
}

export function HeroCarousel({ spotlightProducts }: HeroCarouselProps) {
  const prefersReducedMotion = useReducedMotion();
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: spotlightProducts.length > 1 });
  const [selectedIndex, setSelectedIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi, onSelect]);

  // Fallback editorial hero when no products exist yet
  if (spotlightProducts.length === 0) {
    return (
      <section className="border-b border-border bg-muted/40">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:px-8 lg:py-24">
          <div className="max-w-2xl space-y-5">
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Independent stores, one effortless cart.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Shop curated goods from verified merchants with real-time warehouse
              inventory, transparent pricing, and verified buyer reviews.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button asChild size="lg" className="rounded-full px-6">
                <Link href="/products">
                  Explore Catalog
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="rounded-full px-6">
                <Link href="/account/become-vendor">Open a Store</Link>
              </Button>
            </div>
          </div>
          <div className="flex size-56 shrink-0 items-center justify-center rounded-3xl border border-border bg-card text-primary lg:size-72">
            <ShoppingBag className="size-24 opacity-80" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Featured marketplace highlights"
      className="relative border-b border-border bg-muted/35"
    >
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <div className="overflow-hidden rounded-3xl border border-border bg-card" ref={emblaRef}>
          <div className="flex">
            {spotlightProducts.map((product, index) => {
              const primaryVariant = getPrimaryVariant(product);
              const pricing = getProductPricingSummary(product);
              const imageUrl = getProductPrimaryImage(product, primaryVariant?.id ?? null);
              const isActive = index === selectedIndex;

              return (
                <div
                  key={product.id}
                  aria-hidden={!isActive}
                  inert={!isActive ? true : undefined}
                  className="min-w-0 flex-[0_0_100%]"
                >
                  <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-14">
                    {/* Text column */}
                    <motion.div
                      initial={false}
                      animate={
                        prefersReducedMotion
                          ? { opacity: 1, y: 0 }
                          : { opacity: isActive ? 1 : 0.7, y: isActive ? 0 : 8 }
                      }
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-5 lg:col-span-7"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {pricing.discountPercent !== null ? (
                          <Badge variant="destructive" className="rounded-full px-3 py-1 text-xs font-semibold">
                            Save {pricing.discountPercent}%
                          </Badge>
                        ) : null}
                        {product.vendor ? (
                          <Badge variant="secondary" className="gap-1.5 rounded-full px-3 py-1 text-xs font-medium">
                            <Store className="size-3 text-primary" />
                            {product.vendor.name}
                          </Badge>
                        ) : null}
                      </div>

                      {index === 0 ? (
                        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                          {product.title}
                        </h1>
                      ) : (
                        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                          {product.title}
                        </h2>
                      )}

                      <p className="line-clamp-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                        {product.description ||
                          'Direct from an active merchant warehouse with real-time stock confirmation and verified buyer reviews.'}
                      </p>

                      <div className="pt-1">
                        <PriceDisplay
                          price={pricing.displayPrice}
                          compareAtPrice={pricing.compareAtPrice}
                          size="lg"
                          showDiscountBadge={false}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <Button asChild size="lg" className="rounded-full px-6">
                          <Link href={`/product/${product.id}`}>
                            Shop Now
                            <ArrowRight className="size-4" />
                          </Link>
                        </Button>
                        <Button asChild variant="outline" size="lg" className="rounded-full px-6">
                          <Link href="/products">Browse All Products</Link>
                        </Button>
                      </div>
                    </motion.div>

                    {/* Image column */}
                    <div className="lg:col-span-5">
                      <Link
                        href={`/product/${product.id}`}
                        className="block aspect-4/3 overflow-hidden rounded-2xl bg-muted lg:aspect-square"
                      >
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={product.title}
                            className="size-full object-cover transition-transform duration-500 ease-out hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center text-muted-foreground">
                            <Package className="size-16 opacity-35" />
                          </div>
                        )}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Carousel controls */}
        {spotlightProducts.length > 1 ? (
          <div className="mt-4 flex items-center justify-between">
            <div className="flex items-center gap-2" role="tablist" aria-label="Hero slides">
              {spotlightProducts.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === selectedIndex}
                  aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                  onClick={() => emblaApi?.scrollTo(idx)}
                  className={cn(
                    'h-2 rounded-full transition-all duration-200',
                    idx === selectedIndex
                      ? 'w-7 bg-primary'
                      : 'w-2 bg-border hover:bg-muted-foreground/50'
                  )}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => emblaApi?.scrollPrev()}
                aria-label="Previous highlight"
                className="size-9 rounded-full"
              >
                <ArrowLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => emblaApi?.scrollNext()}
                aria-label="Next highlight"
                className="size-9 rounded-full"
              >
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
