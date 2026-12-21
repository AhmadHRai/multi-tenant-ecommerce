import { getAdminProducts } from '@/features/admin/api';
import { ADMIN_STAFF_ROLES } from '@/features/admin/permissions';
import { AdminProductsView } from '@/features/admin/products/admin-products-view';
import {
  productStatusSchema,
  type AdminProductStatus,
} from '@/features/admin/types';
import { requirePlatformRole } from '@/shared/auth/guards';

interface AdminProductsPageProps {
  readonly searchParams: Promise<{
    readonly page?: string;
    readonly q?: string;
    readonly search?: string;
    readonly status?: string;
    readonly vendorId?: string;
    readonly categoryId?: string;
  }>;
}

export default async function AdminProductsPage({
  searchParams,
}: AdminProductsPageProps) {
  const [user, params] = await Promise.all([
    requirePlatformRole(ADMIN_STAFF_ROLES),
    searchParams,
  ]);

  const page = Math.max(1, Number(params.page) || 1);
  const search = params.q ?? params.search ?? '';
  const parsedStatus = productStatusSchema.safeParse(params.status);
  const status: AdminProductStatus | undefined = parsedStatus.success
    ? parsedStatus.data
    : undefined;
  const vendorId = params.vendorId?.trim() || undefined;
  const categoryId = params.categoryId?.trim() || undefined;

  const result = await getAdminProducts({
    page,
    limit: 20,
    search,
    status,
    vendorId,
    categoryId,
  });

  return (
    <AdminProductsView
      products={result.data}
      meta={result.meta}
      role={user.platformRole}
      initialSearch={search}
      initialStatus={status ?? 'all'}
      initialVendorId={vendorId}
      initialCategoryId={categoryId}
    />
  );
}
