import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import {
  fetchAttributeDefinitions,
  fetchCategoryTree,
} from '@/features/erp/catalog/api';
import { ProductForm } from '@/features/erp/catalog/product-form';
import { EmptyState } from '@/shared/ui/empty-state';

export default async function DashboardCreateProductPage() {
  const vendorCtx = await getErpVendorContext();
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'catalog:write')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to create products."
      />
    );
  }

  const [categories, attributeSuggestions] = await Promise.all([
    fetchCategoryTree(),
    fetchAttributeDefinitions(),
  ]);

  return (
    <ProductForm
      vendorId={active.vendor.id}
      categories={categories}
      attributeSuggestions={attributeSuggestions}
    />
  );
}
