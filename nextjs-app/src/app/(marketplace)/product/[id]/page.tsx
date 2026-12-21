import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import {
  fetchProductReviewAggregates,
  fetchProductReviews,
  fetchPublicProductById,
  fetchReviewEligibility,
} from '@/features/catalog/api';
import { ProductDetailView } from '@/features/catalog/views/product-detail-view';
import { getSession } from '@/shared/auth/session';

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = await fetchPublicProductById(id);
  if (!product) {
    return { title: 'Product Not Found' };
  }
  return {
    title: product.title,
    description: product.description.slice(0, 160),
  };
}

export default async function ProductDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  const { id } = await params;
  const [product, session] = await Promise.all([
    fetchPublicProductById(id),
    getSession(),
  ]);

  if (!product) {
    notFound();
  }

  const [reviews, aggregates, eligibility] = await Promise.all([
    fetchProductReviews(product.id),
    fetchProductReviewAggregates(product.id),
    session
      ? fetchReviewEligibility(product.id)
      : Promise.resolve({ isEligible: false }),
  ]);

  return (
    <ProductDetailView
      product={product}
      reviews={reviews}
      aggregates={aggregates}
      eligibility={eligibility}
      isAuthenticated={session !== null}
    />
  );
}
