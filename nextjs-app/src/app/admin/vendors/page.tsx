import { getAdminVendors } from '@/features/admin/api';
import { ADMIN_STAFF_ROLES } from '@/features/admin/permissions';
import {
  vendorStatusSchema,
  type AdminVendorStatus,
} from '@/features/admin/types';
import { AdminVendorsView } from '@/features/admin/vendors/vendors-view';
import { requirePlatformRole } from '@/shared/auth/guards';

interface AdminVendorsPageProps {
  readonly searchParams: Promise<{
    readonly page?: string;
    readonly q?: string;
    readonly search?: string;
    readonly status?: string;
  }>;
}

export default async function AdminVendorsPage({
  searchParams,
}: AdminVendorsPageProps) {
  const [user, params] = await Promise.all([
    requirePlatformRole(ADMIN_STAFF_ROLES),
    searchParams,
  ]);

  const page = Math.max(1, Number(params.page) || 1);
  const search = params.q ?? params.search ?? '';
  const parsedStatus = vendorStatusSchema.safeParse(params.status);
  const status: AdminVendorStatus | undefined = parsedStatus.success
    ? parsedStatus.data
    : undefined;

  const result = await getAdminVendors({
    page,
    limit: 20,
    search,
    status,
  });

  return (
    <AdminVendorsView
      vendors={result.data}
      meta={result.meta}
      role={user.platformRole}
      rootDomain={process.env.NEXT_PUBLIC_ROOT_DOMAIN}
      initialSearch={search}
      initialStatus={status ?? 'all'}
    />
  );
}
