import type { Metadata } from 'next';

import { fetchBuyerReviews } from '@/features/account/api';
import { ReviewsView } from '@/features/account/views/reviews-view';

export const metadata: Metadata = {
  title: 'My Reviews | My Account | MTEcom',
};

export default async function AccountReviewsPage() {
  const reviews = await fetchBuyerReviews();
  return <ReviewsView reviews={reviews} />;
}
