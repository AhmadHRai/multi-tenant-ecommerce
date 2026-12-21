import {
  fetchVendorAnalyticsOverview,
  fetchVendorReorderQueue,
  fetchVendorSalesSeries,
  fetchVendorTopProducts,
} from '@/features/erp/api';
import { AnalyticsView } from '@/features/erp/analytics/analytics-view';
import { resolveAnalyticsDateRange } from '@/features/erp/analytics/date-range';
import { getErpVendorContext } from '@/features/erp/context';
import { ErpAccessDeniedState } from '@/features/erp/layout/erp-empty-states';
import { hasVendorPermission } from '@/features/erp/permissions';

export default async function DashboardAnalyticsPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly range?: string }>;
}) {
  const [vendorCtx, params] = await Promise.all([
    getErpVendorContext(),
    searchParams,
  ]);

  const vendorId = vendorCtx.activeMembership?.vendor.id;
  if (!vendorId) return null;
  if (!hasVendorPermission(vendorCtx.permissions, 'analytics:read')) {
    return <ErpAccessDeniedState moduleName="Analytics" />;
  }

  const resolved = resolveAnalyticsDateRange(params.range);

  const [overview, salesSeries, topProducts, reorderQueue] = await Promise.all([
    fetchVendorAnalyticsOverview(vendorId, {
      from: resolved.from,
      to: resolved.to,
    }),
    fetchVendorSalesSeries(vendorId, {
      from: resolved.from,
      to: resolved.to,
      granularity: resolved.granularity,
    }),
    fetchVendorTopProducts(vendorId, {
      from: resolved.from,
      to: resolved.to,
      limit: 15,
    }),
    fetchVendorReorderQueue(vendorId, { page: 1, limit: 15 }),
  ]);

  return (
    <AnalyticsView
      title="Analytics & Unit Economics"
      description={`Detailed financial performance, gross margins, and SKU velocity (${resolved.label}).`}
      range={resolved.key}
      overview={overview}
      salesSeries={salesSeries}
      topProducts={topProducts}
      reorderQueue={reorderQueue.items}
    />
  );
}
