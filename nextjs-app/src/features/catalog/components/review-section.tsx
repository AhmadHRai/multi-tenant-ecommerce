'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BadgeCheck, ChevronLeft, ChevronRight, MessageSquarePlus, Star } from 'lucide-react';
import { toast } from 'sonner';

import { upsertReviewAction } from '@/features/catalog/actions';
import type {
  ProductReviewItem,
  ReviewAggregates,
  ReviewEligibility,
} from '@/features/catalog/types';
import { formatDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';

const reviewFormSchema = z.object({
  rating: z.number().int().min(1, 'Select a rating').max(5),
  title: z.string().trim().max(120, 'Title must be 120 characters or fewer').optional(),
  body: z.string().trim().max(2000, 'Review must be 2000 characters or fewer').optional(),
});

type ReviewFormValues = z.infer<typeof reviewFormSchema>;

export interface ReviewSectionProps {
  readonly productId: string;
  readonly reviews: readonly ProductReviewItem[];
  readonly aggregates: ReviewAggregates;
  readonly eligibility: ReviewEligibility;
  readonly isAuthenticated: boolean;
}

const REVIEWS_PER_PAGE = 5;
const STAR_LEVELS = [5, 4, 3, 2, 1] as const;

export function ReviewSection({
  productId,
  reviews,
  aggregates,
  eligibility,
  isAuthenticated,
}: ReviewSectionProps) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [isSubmitting, startSubmit] = useTransition();

  const totalPages = Math.max(1, Math.ceil(reviews.length / REVIEWS_PER_PAGE));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const paginatedReviews = reviews.slice(
    (safePage - 1) * REVIEWS_PER_PAGE,
    safePage * REVIEWS_PER_PAGE
  );

  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: {
      rating: eligibility.existingReview?.rating ?? 5,
      title: eligibility.existingReview?.title ?? '',
      body: eligibility.existingReview?.body ?? '',
    },
  });

  const watchedRating = useWatch({ control: form.control, name: 'rating' }) ?? 5;

  function handleModalOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      form.reset({
        rating: eligibility.existingReview?.rating ?? 5,
        title: eligibility.existingReview?.title ?? '',
        body: eligibility.existingReview?.body ?? '',
      });
    }
    setModalOpen(nextOpen);
  }

  function onSubmit(values: ReviewFormValues) {
    const orderItemId = eligibility.orderItemId;
    if (!eligibility.isEligible || !orderItemId) {
      toast.error('You need a verified purchase to review this product.');
      return;
    }

    startSubmit(async () => {
      const result = await upsertReviewAction({
        productId,
        orderItemId,
        rating: values.rating,
        title: values.title,
        body: values.body,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(
        eligibility.existingReview ? 'Review updated' : 'Verified review published'
      );
      setModalOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Summary + Histogram */}
      <div className="space-y-6 rounded-2xl border border-border bg-card p-6 lg:col-span-4">
        <div className="space-y-1">
          <div className="flex items-baseline gap-2.5">
            <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums">
              {aggregates.averageRating.toFixed(1)}
            </span>
            <span className="text-sm text-muted-foreground">out of 5</span>
          </div>
          <div className="flex items-center gap-1">
            {STAR_LEVELS.slice()
              .reverse()
              .map((star) => (
                <Star
                  key={star}
                  className={cn(
                    'size-4',
                    star <= Math.round(aggregates.averageRating)
                      ? 'fill-primary text-primary'
                      : 'text-muted-foreground/30'
                  )}
                />
              ))}
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            Based on {aggregates.totalCount}{' '}
            {aggregates.totalCount === 1 ? 'verified review' : 'verified reviews'}
          </p>
        </div>

        {/* Rating distribution bars */}
        <div className="space-y-2.5">
          {STAR_LEVELS.map((star) => {
            const count = aggregates.distribution[star] ?? 0;
            const pct =
              aggregates.totalCount > 0
                ? Math.round((count / aggregates.totalCount) * 100)
                : 0;
            return (
              <div key={star} className="flex items-center gap-3 text-xs">
                <span className="w-8 shrink-0 font-medium text-foreground tabular-nums">
                  {star} ★
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 shrink-0 text-right text-muted-foreground tabular-nums">
                  {count}
                </span>
              </div>
            );
          })}
        </div>

        {/* Eligibility-gated Write a Review button */}
        <div className="border-t border-border pt-4">
          {!isAuthenticated ? (
            <div className="space-y-2.5">
              <p className="text-xs text-muted-foreground">
                Purchased this item? Sign in to leave a verified review.
              </p>
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href={`/login?redirect=${encodeURIComponent(`/product/${productId}`)}`}>
                  Sign in to review
                </Link>
              </Button>
            </div>
          ) : eligibility.isEligible ? (
            <Dialog open={modalOpen} onOpenChange={handleModalOpenChange}>
              <DialogTrigger asChild>
                <Button className="w-full gap-2">
                  <MessageSquarePlus className="size-4" />
                  {eligibility.existingReview ? 'Edit Your Review' : 'Write a Review'}
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>
                    {eligibility.existingReview
                      ? 'Update your verified review'
                      : 'Write a verified review'}
                  </DialogTitle>
                  <DialogDescription>
                    Share your experience with this product. Your review will carry a
                    Verified Purchase badge.
                  </DialogDescription>
                </DialogHeader>

                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Overall rating</Label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => form.setValue('rating', value)}
                          aria-label={`Rate ${value} out of 5 stars`}
                          aria-pressed={value === watchedRating}
                          className="rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Star
                            className={cn(
                              'size-6',
                              value <= watchedRating
                                ? 'fill-primary text-primary'
                                : 'text-muted-foreground/40'
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="review-title">Headline (optional)</Label>
                    <Input
                      id="review-title"
                      placeholder="Summarize your experience"
                      {...form.register('title')}
                    />
                    {form.formState.errors.title ? (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.title.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="review-body">Review details</Label>
                    <Textarea
                      id="review-body"
                      rows={4}
                      placeholder="What stood out about the quality, fit, or delivery?"
                      {...form.register('body')}
                    />
                    {form.formState.errors.body ? (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.body.message}
                      </p>
                    ) : null}
                  </div>

                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setModalOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting ? 'Saving...' : 'Submit Review'}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          ) : (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Only buyers who have ordered this product can submit a verified review.
            </p>
          )}
        </div>
      </div>

      {/* Review List */}
      <div className="space-y-4 lg:col-span-8">
        {paginatedReviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <p className="text-base font-semibold text-foreground">
              No reviews yet
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Verified buyers will see their reviews published here.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {paginatedReviews.map((review) => (
                <article
                  key={review.id}
                  className="space-y-2.5 rounded-2xl border border-border bg-card p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {review.user?.name || 'Verified Buyer'}
                      </span>
                      {review.isVerifiedPurchase ? (
                        <Badge
                          variant="secondary"
                          className="gap-1 rounded-full px-2 py-0 text-[11px] font-medium"
                        >
                          <BadgeCheck className="size-3 text-primary" />
                          Verified Purchase
                        </Badge>
                      ) : null}
                    </div>
                    <time className="text-xs text-muted-foreground">
                      {formatDate(review.createdAt)}
                    </time>
                  </div>

                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={cn(
                          'size-3.5',
                          star <= review.rating
                            ? 'fill-primary text-primary'
                            : 'text-muted-foreground/30'
                        )}
                      />
                    ))}
                  </div>

                  {review.title ? (
                    <h4 className="text-sm font-semibold text-foreground">
                      {review.title}
                    </h4>
                  ) : null}

                  {review.body ? (
                    <p className="max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
                      {review.body}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>

            {totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-muted-foreground tabular-nums">
                  Page {safePage} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage(Math.max(1, safePage - 1))}
                  >
                    <ChevronLeft className="size-4" />
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                  >
                    Next
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
