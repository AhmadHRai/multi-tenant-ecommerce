'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

export interface SectionCarouselProps {
  readonly items: readonly ReactNode[];
  readonly itemClassName?: string;
  readonly ariaLabel?: string;
}

export function SectionCarousel({
  items,
  itemClassName = 'basis-4/5 sm:basis-1/2 lg:basis-1/3 xl:basis-1/4',
  ariaLabel = 'Storefront carousel',
}: SectionCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
    dragFree: true,
  });

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setCanPrev(emblaApi.canScrollPrev());
    setCanNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on('init', onSelect);
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    const frameId = requestAnimationFrame(onSelect);
    return () => {
      cancelAnimationFrame(frameId);
      emblaApi.off('init', onSelect);
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi, onSelect]);

  return (
    <div className="relative" role="region" aria-roledescription="carousel" aria-label={ariaLabel}>
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="-ml-4 flex">
          {items.map((item, idx) => (
            <div key={idx} className={cn('min-w-0 shrink-0 grow-0 pl-4', itemClassName)}>
              {item}
            </div>
          ))}
        </div>
      </div>

      {canPrev ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => emblaApi?.scrollPrev()}
          aria-label="Previous items"
          className="absolute -left-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-background/95 shadow-md sm:inline-flex"
        >
          <ChevronLeft className="size-4" />
        </Button>
      ) : null}

      {canNext ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => emblaApi?.scrollNext()}
          aria-label="Next items"
          className="absolute -right-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-background/95 shadow-md sm:inline-flex"
        >
          <ChevronRight className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}
