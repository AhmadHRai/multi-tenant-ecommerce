export function toDecimalNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatCurrency(
  value: string | number | null | undefined,
  currency = 'USD',
  locale = 'en-US'
): string {
  const amount = toDecimalNumber(value);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatPercent(value: number, fractionDigits = 1): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toFixed(fractionDigits)}%`;
}

export function formatDate(
  value: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  },
  locale = 'en-US'
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    ...options,
  }).format(date);
}

export function computeDiscountPercent(
  price: string | number,
  compareAtPrice: string | number | null | undefined
): number | null {
  const current = toDecimalNumber(price);
  const compareAt = toDecimalNumber(compareAtPrice);
  if (compareAt <= 0 || current <= 0 || compareAt <= current) {
    return null;
  }
  return Math.round(((compareAt - current) / compareAt) * 100);
}
