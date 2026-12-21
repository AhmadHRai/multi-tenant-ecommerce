import {
  getAdminAttributes,
  getAdminCategoriesTree,
} from '@/features/admin/api';
import { AdminCategoriesView } from '@/features/admin/categories/categories-view';
import { requirePlatformRole } from '@/shared/auth/guards';

export default async function AdminCategoriesPage() {
  await requirePlatformRole(['platform_admin', 'platform_ops']);
  const [categories, attributes] = await Promise.all([
    getAdminCategoriesTree(),
    getAdminAttributes(),
  ]);

  return (
    <AdminCategoriesView categories={categories} attributes={attributes} />
  );
}
