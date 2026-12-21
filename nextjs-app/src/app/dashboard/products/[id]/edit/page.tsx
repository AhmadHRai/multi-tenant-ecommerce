import { notFound } from 'next/navigation';

import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import {
  fetchAttributeDefinitions,
  fetchCategoryTree,
  fetchVendorProduct,
} from '@/features/erp/catalog/api';
import { ProductForm } from '@/features/erp/catalog/product-form';
import { EmptyState } from '@/shared/ui/empty-state';

interface EditProductPageProps {
  readonly params: Promise<{ readonly id: string }>;
}

export default async function DashboardEditProductPage({
  params,
}: EditProductPageProps) {
  const [{ id }, vendorCtx] = await Promise.all([
    params,
    getErpVendorContext(),
  ]);
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'catalog:write')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to edit products."
      />
    );
  }

  const [product, categories, attributeSuggestions] = await Promise.all([
    fetchVendorProduct(active.vendor.id, id),
    fetchCategoryTree(),
    fetchAttributeDefinitions(),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <ProductForm
      vendorId={active.vendor.id}
      categories={categories}
      attributeSuggestions={attributeSuggestions}
      initialProduct={product}
    />
  );
}
