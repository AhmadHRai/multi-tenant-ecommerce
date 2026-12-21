import type { ReactNode } from 'react';

import { AdminShell } from '@/features/admin/layout/admin-shell';
import { ADMIN_STAFF_ROLES } from '@/features/admin/permissions';
import { requirePlatformRole } from '@/shared/auth/guards';

export default async function AdminLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const user = await requirePlatformRole(ADMIN_STAFF_ROLES);

  return (
    <AdminShell
      role={user.platformRole}
      userEmail={user.email}
      userName={user.name}
    >
      {children}
    </AdminShell>
  );
}
