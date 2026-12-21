import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import {
  fetchCategoryTree,
  fetchVendorProducts,
} from '@/features/erp/catalog/api';
import {
  fetchVendorSections,
  fetchVendorStorefrontProfile,
} from '@/features/erp/storefront-builder/api';
import { StorefrontBuilderView } from '@/features/erp/storefront-builder/storefront-builder-view';
import { EmptyState } from '@/shared/ui/empty-state';

export default async function DashboardStorefrontPage() {
  const vendorCtx = await getErpVendorContext();
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'storefront:write')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to customize the storefront."
      />
    );
  }

  const [profile, sections, products, categories] = await Promise.all([
    fetchVendorStorefrontProfile(active.vendor.slug),
    fetchVendorSections(active.vendor.id),
    fetchVendorProducts(active.vendor.id),
    fetchCategoryTree(),
  ]);

  if (!profile) {
    return (
      <EmptyState
        title="Storefront Unavailable"
        description="Unable to load storefront configuration right now."
      />
    );
  }

  return (
    <StorefrontBuilderView
      vendorId={active.vendor.id}
      profile={profile}
      sections={sections}
      products={products}
      categories={categories}
    />
  );
}
