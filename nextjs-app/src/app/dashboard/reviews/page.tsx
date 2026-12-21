import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import { fetchVendorReviews } from '@/features/erp/marketing/api';
import { ReviewsView } from '@/features/erp/marketing/reviews-view';
import { EmptyState } from '@/shared/ui/empty-state';

export default async function DashboardReviewsPage() {
  const vendorCtx = await getErpVendorContext();
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'reviews:moderate')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to moderate reviews."
      />
    );
  }

  const reviews = await fetchVendorReviews(active.vendor.id);

  return <ReviewsView vendorId={active.vendor.id} reviews={reviews} />;
}
