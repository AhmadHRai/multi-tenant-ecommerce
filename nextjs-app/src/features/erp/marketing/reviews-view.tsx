'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Flag, Lock, Star } from 'lucide-react';
import { toast } from 'sonner';

import type { VendorReview } from '@/features/erp/marketing/types';
import { moderateVendorReviewAction } from '@/features/erp/marketing/actions';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageHeader } from '@/shared/ui/page-header';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { formatDate } from '@/shared/lib/format';

interface ReviewsViewProps {
  readonly vendorId: string;
  readonly reviews: readonly VendorReview[];
}

export function ReviewsView({ vendorId, reviews }: ReviewsViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<string>('all');

  const counts = useMemo(() => {
    let published = 0;
    let flagged = 0;
    let removed = 0;
    for (const r of reviews) {
      if (r.status === 'published') published += 1;
      else if (r.status === 'flagged') flagged += 1;
      else if (r.status === 'removed') removed += 1;
    }
    return { all: reviews.length, published, flagged, removed };
  }, [reviews]);

  const filtered = useMemo(
    () =>
      tab === 'all' ? reviews : reviews.filter((r) => r.status === tab),
    [reviews, tab]
  );

  const handleModerate = (
    reviewId: string,
    status: 'published' | 'flagged'
  ): void => {
    startTransition(async () => {
      const result = await moderateVendorReviewAction({
        vendorId,
        reviewId,
        status,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        status === 'published' ? 'Review published.' : 'Review flagged.'
      );
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Reviews"
        description="Monitor verified product reviews and flag inappropriate content."
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All ({counts.all})</TabsTrigger>
          <TabsTrigger value="published">
            Published ({counts.published})
          </TabsTrigger>
          <TabsTrigger value="flagged">Flagged ({counts.flagged})</TabsTrigger>
          <TabsTrigger value="removed">Removed ({counts.removed})</TabsTrigger>
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <EmptyState
          title="No reviews found"
          description="Customer reviews for your products will appear here."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((review) => (
            <Card key={review.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`size-4 ${
                            i < review.rating
                              ? 'fill-current'
                              : 'text-muted-foreground/30'
                          }`}
                        />
                      ))}
                    </div>
                    <StatusBadge status={review.status} />
                    {review.moderatedByPlatform ? (
                      <Badge
                        variant="outline"
                        className="gap-1 text-[10px] text-muted-foreground"
                      >
                        <Lock className="size-2.5" />
                        Platform Locked
                      </Badge>
                    ) : null}
                    <span className="text-xs text-muted-foreground">
                      {formatDate(review.createdAt)}
                    </span>
                  </div>

                  {review.moderatedByPlatform && review.moderationReason ? (
                    <p className="text-xs text-destructive">
                      Platform note: {review.moderationReason}
                    </p>
                  ) : null}

                  {review.title ? (
                    <p className="font-semibold text-foreground">
                      {review.title}
                    </p>
                  ) : null}

                  {review.body ? (
                    <p className="text-sm text-muted-foreground">
                      {review.body}
                    </p>
                  ) : null}

                  <p className="text-xs text-muted-foreground">
                    By{' '}
                    {review.user?.email ? (
                      <Link
                        href={`/dashboard/customers?q=${encodeURIComponent(review.user.email)}`}
                        className="font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {review.user.name || review.user.email}
                      </Link>
                    ) : (
                      <span className="font-medium text-foreground">
                        {review.user?.name || 'Buyer'}
                      </span>
                    )}
                    {review.product ? (
                      <>
                        {' '}
                        on{' '}
                        <Link
                          href={`/dashboard/products/${review.product.id}/edit`}
                          className="font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {review.product.title}
                        </Link>
                      </>
                    ) : null}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {review.moderatedByPlatform ? (
                    <span className="text-xs text-muted-foreground">
                      Moderated by platform
                    </span>
                  ) : (
                    <>
                      {review.status !== 'published' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleModerate(review.id, 'published')}
                        >
                          <CheckCircle2 className="size-3.5" />
                          Publish
                        </Button>
                      ) : null}
                      {review.status !== 'flagged' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleModerate(review.id, 'flagged')}
                        >
                          <Flag className="size-3.5 text-destructive" />
                          Flag
                        </Button>
                      ) : null}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
