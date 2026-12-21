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

export default async function DashboardOverviewPage({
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
    return <ErpAccessDeniedState moduleName="Executive Overview" />;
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
      limit: 8,
    }),
    fetchVendorReorderQueue(vendorId, { page: 1, limit: 8 }),
  ]);

  return (
    <AnalyticsView
      title="Executive Overview"
      description={`Real-time unit economics, revenue, and stock health for ${vendorCtx.activeMembership?.vendor.name ?? 'your store'} (${resolved.label}).`}
      range={resolved.key}
      overview={overview}
      salesSeries={salesSeries}
      topProducts={topProducts}
      reorderQueue={reorderQueue.items}
    />
  );
}
