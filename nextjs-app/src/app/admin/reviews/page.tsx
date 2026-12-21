import { getAdminReviews } from '@/features/admin/api';
import { AdminReviewsView } from '@/features/admin/reviews/admin-reviews-view';
import {
  reviewStatusSchema,
  type AdminReviewStatus,
} from '@/features/admin/types';
import { requirePlatformRole } from '@/shared/auth/guards';

interface AdminReviewsPageProps {
  readonly searchParams: Promise<{
    readonly page?: string;
    readonly q?: string;
    readonly search?: string;
    readonly status?: string;
    readonly vendorId?: string;
  }>;
}

export default async function AdminReviewsPage({
  searchParams,
}: AdminReviewsPageProps) {
  await requirePlatformRole(['platform_admin', 'platform_support']);
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const search = params.q ?? params.search ?? '';
  const parsedStatus = reviewStatusSchema.safeParse(params.status);
  const status: AdminReviewStatus | undefined = parsedStatus.success
    ? parsedStatus.data
    : undefined;
  const vendorId = params.vendorId?.trim() || undefined;

  const result = await getAdminReviews({
    page,
    limit: 20,
    status,
    search,
    vendorId,
  });

  return (
    <AdminReviewsView
      reviews={result.data}
      meta={result.meta}
      initialSearch={search}
      initialStatus={status ?? 'all'}
      initialVendorId={vendorId}
    />
  );
}
