'use client';

import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight, Expand, Package } from 'lucide-react';

import type { ProductImageItem } from '@/features/catalog/types';
import { resolveMediaUrl } from '@/shared/lib/media';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/shared/ui/dialog';

export interface ProductGalleryProps {
  readonly images: readonly ProductImageItem[];
  readonly productTitle: string;
  readonly activeImageId?: string | null;
  readonly activeVariantId?: string | null;
}

export function ProductGallery({
  images,
  productTitle,
  activeImageId = null,
  activeVariantId = null,
}: ProductGalleryProps) {
  const resolvedImages = images
    .map((img) => ({ id: img.id, url: resolveMediaUrl(img.url) }))
    .filter((img): img is { readonly id: string; readonly url: string } => img.url !== null);

  const targetIndex = activeImageId
    ? resolvedImages.findIndex((img) => img.id === activeImageId)
    : -1;
  const initialIndex = targetIndex >= 0 ? targetIndex : 0;

  const [selectedIndex, setSelectedIndex] = useState(initialIndex);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [mainRef, mainApi] = useEmblaCarousel({
    loop: resolvedImages.length > 1,
    startIndex: initialIndex,
  });
  const [thumbRef, thumbApi] = useEmblaCarousel({
    containScroll: 'keepSnaps',
    dragFree: true,
    startIndex: initialIndex,
  });

  // Jump to the linked image whenever the selected variant changes
  useEffect(() => {
    if (targetIndex < 0) return;
    mainApi?.scrollTo(targetIndex);
    thumbApi?.scrollTo(targetIndex);
  }, [targetIndex, activeVariantId, mainApi, thumbApi]);

  const onSelect = useCallback(() => {
    if (!mainApi) return;
    const idx = mainApi.selectedScrollSnap();
    setSelectedIndex(idx);
    thumbApi?.scrollTo(idx);
  }, [mainApi, thumbApi]);

  useEffect(() => {
    if (!mainApi) return;
    mainApi.on('select', onSelect);
    mainApi.on('reInit', onSelect);
    return () => {
      mainApi.off('select', onSelect);
      mainApi.off('reInit', onSelect);
    };
  }, [mainApi, onSelect]);

  const handleThumbClick = useCallback(
    (index: number) => {
      if (!mainApi) return;
      mainApi.scrollTo(index);
    },
    [mainApi]
  );

  if (resolvedImages.length === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-2xl border border-border bg-muted text-muted-foreground">
        <Package className="size-16 opacity-40" />
      </div>
    );
  }

  const safeIndex = Math.min(
    selectedIndex,
    Math.max(0, resolvedImages.length - 1)
  );
  const activeImage = resolvedImages[safeIndex] ?? resolvedImages[0];

  return (
    <div className="space-y-3">
      {/* Main Carousel */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-muted">
        <div className="overflow-hidden" ref={mainRef}>
          <div className="flex">
            {resolvedImages.map((img, idx) => (
              <div key={img.id} className="min-w-0 flex-[0_0_100%]">
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`Zoom image ${idx + 1} of ${productTitle}`}
                  className="group relative block aspect-square w-full cursor-zoom-in overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <img
                    src={img.url}
                    alt={`${productTitle} — view ${idx + 1}`}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Zoom trigger */}
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => setLightboxOpen(true)}
          aria-label="Open full-screen gallery"
          className="absolute bottom-3 right-3 size-9 rounded-full bg-background/90 text-foreground backdrop-blur-xs hover:bg-background"
        >
          <Expand className="size-4" />
        </Button>

        {resolvedImages.length > 1 ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => mainApi?.scrollPrev()}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 size-9 -translate-y-1/2 rounded-full bg-background/90 text-foreground backdrop-blur-xs hover:bg-background"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => mainApi?.scrollNext()}
              aria-label="Next image"
              className="absolute right-3 top-1/2 size-9 -translate-y-1/2 rounded-full bg-background/90 text-foreground backdrop-blur-xs hover:bg-background"
            >
              <ChevronRight className="size-4" />
            </Button>
          </>
        ) : null}
      </div>

      {/* Thumbnails */}
      {resolvedImages.length > 1 ? (
        <div className="overflow-hidden" ref={thumbRef}>
          <div className="flex gap-2.5">
            {resolvedImages.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => handleThumbClick(idx)}
                aria-label={`Select image ${idx + 1}`}
                aria-current={idx === safeIndex ? 'true' : undefined}
                className={cn(
                  'relative aspect-square w-18 shrink-0 overflow-hidden rounded-xl border-2 bg-muted transition-all',
                  idx === safeIndex
                    ? 'border-primary'
                    : 'border-transparent opacity-70 hover:opacity-100'
                )}
              >
                <img
                  src={img.url}
                  alt={`${productTitle} thumbnail ${idx + 1}`}
                  className="size-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Lightbox Dialog */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-4xl border-border bg-card p-3 sm:p-5">
          <DialogTitle className="sr-only">{productTitle} image zoom</DialogTitle>
          <div className="relative flex items-center justify-center overflow-hidden rounded-xl bg-muted">
            {activeImage ? (
              <img
                src={activeImage.url}
                alt={`${productTitle} zoomed`}
                className="max-h-[78vh] w-auto object-contain"
              />
            ) : null}

            {resolvedImages.length > 1 ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={() => {
                    const prev =
                      (safeIndex - 1 + resolvedImages.length) %
                      resolvedImages.length;
                    handleThumbClick(prev);
                  }}
                  aria-label="Previous zoomed image"
                  className="absolute left-3 top-1/2 size-10 -translate-y-1/2 rounded-full bg-background/90"
                >
                  <ChevronLeft className="size-5" />
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={() => {
                    const next = (safeIndex + 1) % resolvedImages.length;
                    handleThumbClick(next);
                  }}
                  aria-label="Next zoomed image"
                  className="absolute right-3 top-1/2 size-10 -translate-y-1/2 rounded-full bg-background/90"
                >
                  <ChevronRight className="size-5" />
                </Button>
              </>
            ) : null}
          </div>

          <p className="text-center text-xs text-muted-foreground tabular-nums">
            {safeIndex + 1} / {resolvedImages.length}
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
