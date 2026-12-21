import Link from 'next/link';
import { BadgeCheck, Package, Star } from 'lucide-react';

import type { BuyerReviewItem } from '@/features/account/types';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageHeader } from '@/shared/ui/page-header';
import { StatusBadge } from '@/shared/ui/status-badge';

export interface ReviewsViewProps {
  readonly reviews: readonly BuyerReviewItem[];
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function ReviewsView({ reviews }: ReviewsViewProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="My Reviews"
        description="Verified product reviews you have submitted after receiving your orders."
      />

      {reviews.length === 0 ? (
        <EmptyState
          icon={<Star className="size-6" />}
          title="No reviews submitted yet"
          description="Once an order is delivered, you can leave a verified purchase review on any product page."
          action={
            <Button asChild>
              <Link href="/account/orders">View Your Orders</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => {
            const product = review.product;
            const imageUrl = resolveMediaUrl(product?.images?.[0]?.url ?? null);

            return (
              <Card
                key={review.id}
                className="rounded-2xl border-border bg-card"
              >
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row">
                  <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={product?.title ?? 'Reviewed product'}
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-muted-foreground">
                        <Package className="size-6 opacity-40" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {product ? (
                        <Link
                          href={`/product/${product.id}`}
                          className="line-clamp-1 text-sm font-semibold text-foreground hover:text-primary"
                        >
                          {product.title}
                        </Link>
                      ) : (
                        <Link
                          href={`/product/${review.productId}`}
                          className="text-sm font-semibold text-foreground hover:text-primary"
                        >
                          View Product
                        </Link>
                      )}

                      <div className="flex items-center gap-2">
                        <StatusBadge status={review.status} />
                        <span className="text-xs text-muted-foreground">
                          {formatDate(review.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        role="img"
                        className="flex items-center gap-0.5 text-primary"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star
                            key={idx}
                            aria-hidden="true"
                            className={
                              idx < review.rating
                                ? 'size-3.5 fill-current'
                                : 'size-3.5 text-muted-foreground/30'
                            }
                          />
                        ))}
                      </div>
                      {review.isVerifiedPurchase !== false ? (
                        <Badge
                          variant="secondary"
                          className="gap-1 text-[11px] font-medium"
                        >
                          <BadgeCheck className="size-3 text-primary" />
                          Verified Purchase
                        </Badge>
                      ) : null}
                    </div>

                    {review.title ? (
                      <p className="text-sm font-semibold text-foreground">
                        {review.title}
                      </p>
                    ) : null}

                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {review.body}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
