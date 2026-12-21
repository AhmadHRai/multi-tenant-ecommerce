import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import {
  fetchProductReviewAggregates,
  fetchProductReviews,
  fetchPublicProductById,
  fetchReviewEligibility,
} from '@/features/catalog/api';
import { ProductDetailView } from '@/features/catalog/views/product-detail-view';
import { fetchVendorBySlug } from '@/features/storefront/vendor/api';
import {
  buildVendorHref,
  resolveVendorBasePath,
} from '@/features/storefront/vendor/utils';
import { getSession } from '@/shared/auth/session';

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{
    readonly vendorSlug: string;
    readonly id: string;
  }>;
}): Promise<Metadata> {
  const { vendorSlug, id } = await params;
  const [vendor, product] = await Promise.all([
    fetchVendorBySlug(vendorSlug),
    fetchPublicProductById(id),
  ]);
  if (
    !vendor ||
    vendor.status !== 'active' ||
    !product ||
    product.vendorId !== vendor.id
  ) {
    return { title: 'Product Not Found' };
  }
  return {
    title: product.title,
    description: product.description.slice(0, 160),
  };
}

export default async function VendorProductDetailPage({
  params,
}: {
  readonly params: Promise<{
    readonly vendorSlug: string;
    readonly id: string;
  }>;
}) {
  const { vendorSlug, id } = await params;

  const [vendor, product, session] = await Promise.all([
    fetchVendorBySlug(vendorSlug),
    fetchPublicProductById(id),
    getSession(),
  ]);

  if (!vendor || vendor.status !== 'active' || !product) {
    notFound();
  }

  // Enforce vendor isolation: a product from another vendor must not render here
  if (product.vendorId !== vendor.id) {
    notFound();
  }

  const [reviews, aggregates, eligibility, headersList] = await Promise.all([
    fetchProductReviews(product.id),
    fetchProductReviewAggregates(product.id),
    session
      ? fetchReviewEligibility(product.id)
      : Promise.resolve({ isEligible: false }),
    headers(),
  ]);
  const basePath = resolveVendorBasePath(
    vendorSlug,
    headersList.get('host'),
    process.env.NEXT_PUBLIC_ROOT_DOMAIN
  );

  return (
    <ProductDetailView
      product={product}
      reviews={reviews}
      aggregates={aggregates}
      eligibility={eligibility}
      isAuthenticated={session !== null}
      categoryHrefBase={buildVendorHref(basePath, '/category')}
    />
  );
}
