'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  DollarSign,
  Package,
  Percent,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import {
  ANALYTICS_RANGE_OPTIONS,
  type AnalyticsRangeKey,
} from '@/features/erp/analytics/date-range';
import type {
  AnalyticsOverview,
  ReorderQueueItem,
  SalesSeriesPoint,
  TopProductItem,
} from '@/features/erp/types';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { KpiCard } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { cn } from '@/shared/lib/utils';

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
}

interface AnalyticsViewProps {
  readonly title: string;
  readonly description: string;
  readonly range: AnalyticsRangeKey;
  readonly overview: AnalyticsOverview | null;
  readonly salesSeries: readonly SalesSeriesPoint[];
  readonly topProducts: readonly TopProductItem[];
  readonly reorderQueue: readonly ReorderQueueItem[];
}

export function AnalyticsView({
  title,
  description,
  range,
  overview,
  salesSeries,
  topProducts,
  reorderQueue,
}: AnalyticsViewProps) {
  const router = useRouter();
  const pathname = usePathname();

  const handleRangeChange = (next: AnalyticsRangeKey) => {
    router.push(`${pathname}?range=${next}`);
  };

  const statusData = Object.entries(overview?.ordersByStatus ?? {}).map(
    ([status, count]) => ({
      status: status.replace(/_/g, ' '),
      count,
    })
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-1">
            {ANALYTICS_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => handleRangeChange(opt.key)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  range === opt.key
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
      />

      {/* 8 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Gross Merchandise Value"
          value={formatCurrency(overview?.gmv ?? 0)}
          subtitle="Excl. cancelled & refunded"
          icon={<DollarSign />}
        />
        <KpiCard
          title="Net Revenue"
          value={formatCurrency(overview?.netRevenue ?? 0)}
          subtitle="Subtotal minus discounts"
          icon={<TrendingUp />}
        />
        <KpiCard
          title="Cost of Goods Sold"
          value={formatCurrency(overview?.cogs ?? 0)}
          subtitle="Weighted unit cost"
          icon={<Wallet />}
        />
        <KpiCard
          title="Gross Profit"
          value={formatCurrency(overview?.grossProfit ?? 0)}
          trend={{
            label: `${(overview?.grossMarginPct ?? 0).toFixed(1)}% margin`,
            positive: (overview?.grossMarginPct ?? 0) >= 0,
          }}
          icon={<Percent />}
        />
        <Link href="/dashboard/orders" className="block transition-transform hover:-translate-y-0.5">
          <KpiCard
            title="Order Count"
            value={(overview?.orderCount ?? 0).toLocaleString()}
            subtitle="Active orders in range →"
            icon={<ShoppingBag />}
          />
        </Link>
        <KpiCard
          title="Average Order Value"
          value={formatCurrency(overview?.aov ?? 0)}
          subtitle="GMV / order count"
          icon={<Package />}
        />
        <Link
          href="/dashboard/inventory?lowStockOnly=true"
          className="block transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            title="Low-Stock SKUs"
            value={(overview?.lowStockCount ?? 0).toLocaleString()}
            trend={{
              label:
                (overview?.lowStockCount ?? 0) > 0
                  ? 'Needs reorder'
                  : 'Healthy stock',
              positive: (overview?.lowStockCount ?? 0) === 0,
            }}
            icon={<AlertTriangle />}
          />
        </Link>
        <Link
          href="/dashboard/inventory"
          className="block transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            title="Inventory Valuation"
            value={formatCurrency(overview?.inventoryValuation ?? 0)}
            subtitle="On-hand × unit cost →"
            icon={<Boxes />}
          />
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Revenue vs Gross Profit
            </CardTitle>
            <CardDescription>
              Net revenue and gross profit trend over the selected period
            </CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            {salesSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No sales data recorded in this date range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={[...salesSeries]}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border"
                  />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 12 }}
                    className="fill-muted-foreground"
                  />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    className="fill-muted-foreground"
                    tickFormatter={(v: number) => `$${v}`}
                  />
                  <Tooltip
                    formatter={(value: number | string) =>
                      formatCurrency(Number(value))
                    }
                    contentStyle={{
                      backgroundColor: 'var(--popover)',
                      borderColor: 'var(--border)',
                      borderRadius: '0.5rem',
                      color: 'var(--popover-foreground)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="netRevenue"
                    name="Net Revenue"
                    stroke="var(--chart-1)"
                    fill="var(--chart-1)"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="grossProfit"
                    name="Gross Profit"
                    stroke="var(--chart-2)"
                    fill="var(--chart-2)"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Order Status Breakdown</CardTitle>
            <CardDescription>
              Distribution of orders across fulfillment stages
            </CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            {statusData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No orders in this date range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={statusData}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border"
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="status"
                    width={96}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--popover)',
                      borderColor: 'var(--border)',
                      borderRadius: '0.5rem',
                      color: 'var(--popover-foreground)',
                    }}
                  />
                  <Bar
                    dataKey="count"
                    name="Orders"
                    fill="var(--chart-3)"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tables Row: Top Products & Reorder Queue */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Top Products</CardTitle>
              <CardDescription>
                Highest-revenue SKUs in the selected window
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {topProducts.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No product sales in this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product / SKU</TableHead>
                      <TableHead className="text-right">Units</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Gross Profit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topProducts.map((item) => (
                      <TableRow key={item.variantId || item.productId}>
                        <TableCell>
                          {item.productId ? (
                            <Link
                              href={`/dashboard/products/${item.productId}/edit`}
                              className="font-medium text-foreground hover:text-primary hover:underline"
                            >
                              {item.productTitle}
                            </Link>
                          ) : (
                            <div className="font-medium text-foreground">
                              {item.productTitle}
                            </div>
                          )}
                          {item.sku ? (
                            <div className="font-mono text-xs text-muted-foreground">
                              {item.sku}
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {item.unitsSold}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(item.revenue)}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatCurrency(item.grossProfit)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Reorder Queue</CardTitle>
              <CardDescription>
                SKUs at or below reorder point needing replenishment
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/inventory/purchase-orders">
                Purchase Orders
                <ArrowUpRight className="ml-1 size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {reorderQueue.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                All SKUs are above their reorder points.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>SKU / Warehouse</TableHead>
                      <TableHead className="text-right">Avail.</TableHead>
                      <TableHead className="text-right">Reorder Pt</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reorderQueue.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          {item.productId ? (
                            <Link
                              href={`/dashboard/products/${item.productId}/edit`}
                              className="font-medium text-foreground hover:text-primary hover:underline"
                            >
                              {item.productTitle}
                            </Link>
                          ) : (
                            <div className="font-medium text-foreground">
                              {item.productTitle}
                            </div>
                          )}
                          <Link
                            href={`/dashboard/inventory?search=${encodeURIComponent(item.sku)}`}
                            className="block font-mono text-xs text-muted-foreground hover:text-primary hover:underline"
                          >
                            {item.sku} · {item.warehouseCode}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right font-semibold text-destructive tabular-nums">
                          {item.available}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {item.reorderPoint}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="secondary" asChild>
                            <Link
                              href={`/dashboard/inventory/purchase-orders?create=1&variantId=${encodeURIComponent(item.variantId)}&warehouseId=${encodeURIComponent(item.warehouseId)}&qty=${item.reorderQty}`}
                            >
                              Create PO
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
