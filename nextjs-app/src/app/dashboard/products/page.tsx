import { Suspense } from 'react';

import { getErpVendorContext } from '@/features/erp/context';
import { hasVendorPermission } from '@/features/erp/permissions';
import {
  fetchCategoryTree,
  fetchVendorProducts,
} from '@/features/erp/catalog/api';
import { ProductsView } from '@/features/erp/catalog/products-view';
import { EmptyState } from '@/shared/ui/empty-state';

export default async function DashboardProductsPage() {
  const vendorCtx = await getErpVendorContext();
  const active = vendorCtx.activeMembership;
  if (!active) return null;

  if (!hasVendorPermission(vendorCtx.permissions, 'catalog:read')) {
    return (
      <EmptyState
        title="Access Restricted"
        description="Your current role does not have permission to view the product catalog."
      />
    );
  }

  const [products, categories] = await Promise.all([
    fetchVendorProducts(active.vendor.id),
    fetchCategoryTree(),
  ]);

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
      <ProductsView
        vendorId={active.vendor.id}
        vendorSlug={active.vendor.slug}
        products={products}
        categories={categories}
        canWrite={hasVendorPermission(vendorCtx.permissions, 'catalog:write')}
      />
    </Suspense>
  );
}
