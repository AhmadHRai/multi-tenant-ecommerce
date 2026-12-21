import { getAdminUsers } from '@/features/admin/api';
import {
  platformRoleSchema,
  userStatusSchema,
  type AdminPlatformRole,
  type AdminUserStatus,
} from '@/features/admin/types';
import { AdminUsersView } from '@/features/admin/users/users-view';
import { requirePlatformRole } from '@/shared/auth/guards';

interface AdminUsersPageProps {
  readonly searchParams: Promise<{
    readonly page?: string;
    readonly search?: string;
    readonly q?: string;
    readonly status?: string;
    readonly platformRole?: string;
  }>;
}

export default async function AdminUsersPage({
  searchParams,
}: AdminUsersPageProps) {
  const [user, params] = await Promise.all([
    requirePlatformRole(['platform_admin', 'platform_support']),
    searchParams,
  ]);
  const page = Math.max(1, Number(params.page) || 1);
  const search = params.search ?? params.q ?? '';
  const parsedStatus = userStatusSchema.safeParse(params.status);
  const status: AdminUserStatus | undefined = parsedStatus.success
    ? parsedStatus.data
    : undefined;
  const parsedRole = platformRoleSchema.safeParse(params.platformRole);
  const platformRole: AdminPlatformRole | undefined = parsedRole.success
    ? parsedRole.data
    : undefined;

  const result = await getAdminUsers({
    page,
    limit: 20,
    search,
    status,
    platformRole,
  });

  return (
    <AdminUsersView
      users={result.data}
      meta={result.meta}
      initialSearch={search}
      initialStatus={status ?? 'all'}
      initialRole={platformRole ?? 'all'}
      role={user.platformRole}
      currentUserId={user.id}
    />
  );
}
