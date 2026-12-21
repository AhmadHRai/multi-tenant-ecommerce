export type AnalyticsRangeKey = '7d' | '30d' | '90d' | '1y';

export interface ResolvedAnalyticsRange {
  readonly key: AnalyticsRangeKey;
  readonly label: string;
  readonly from: string;
  readonly to: string;
  readonly granularity: 'day' | 'week' | 'month';
}

export const ANALYTICS_RANGE_OPTIONS: readonly {
  readonly key: AnalyticsRangeKey;
  readonly label: string;
}[] = [
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: '90d', label: '90 Days' },
  { key: '1y', label: '1 Year' },
];

export function normalizeRangeKey(raw?: string | null): AnalyticsRangeKey {
  if (raw === '7d' || raw === '30d' || raw === '90d' || raw === '1y') {
    return raw;
  }
  return '30d';
}

export function resolveAnalyticsDateRange(
  rawKey?: string | null,
  now: Date = new Date()
): ResolvedAnalyticsRange {
  const key = normalizeRangeKey(rawKey);
  const toDate = new Date(now);
  const fromDate = new Date(now);

  let granularity: 'day' | 'week' | 'month' = 'day';
  let label = 'Last 30 days';

  if (key === '7d') {
    fromDate.setUTCDate(fromDate.getUTCDate() - 7);
    granularity = 'day';
    label = 'Last 7 days';
  } else if (key === '30d') {
    fromDate.setUTCDate(fromDate.getUTCDate() - 30);
    granularity = 'day';
    label = 'Last 30 days';
  } else if (key === '90d') {
    fromDate.setUTCDate(fromDate.getUTCDate() - 90);
    granularity = 'week';
    label = 'Last 90 days';
  } else {
    fromDate.setUTCFullYear(fromDate.getUTCFullYear() - 1);
    granularity = 'month';
    label = 'Last 12 months';
  }

  return {
    key,
    label,
    from: fromDate.toISOString(),
    to: toDate.toISOString(),
    granularity,
  };
}
