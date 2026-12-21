import { Badge } from '@/shared/ui/badge';
import {
  computeDiscountPercent,
  formatCurrency,
} from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';

export interface PriceDisplayProps {
  readonly price: string | number;
  readonly compareAtPrice?: string | number | null;
  readonly currency?: string;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly showDiscountBadge?: boolean;
  readonly className?: string;
}

const SIZE_CLASSES = {
  sm: {
    current: 'text-sm font-semibold',
    compare: 'text-xs',
  },
  md: {
    current: 'text-base font-semibold',
    compare: 'text-xs',
  },
  lg: {
    current: 'text-2xl font-bold',
    compare: 'text-sm',
  },
} as const;

/**
 * Displays real pricing from backend `Decimal` values.
 * Only renders a strikethrough compare-at price and `% OFF` badge when
 * `compareAtPrice` is genuinely greater than `price` (never fabricated).
 */
export function PriceDisplay({
  price,
  compareAtPrice,
  currency = 'USD',
  size = 'md',
  showDiscountBadge = true,
  className,
}: PriceDisplayProps) {
  const discountPct = computeDiscountPercent(price, compareAtPrice);

  return (
    <div className={cn('inline-flex flex-wrap items-baseline gap-2', className)}>
      <span className={cn('text-foreground tabular-nums', SIZE_CLASSES[size].current)}>
        {formatCurrency(price, currency)}
      </span>
      {discountPct !== null && compareAtPrice !== null && compareAtPrice !== undefined ? (
        <>
          <span
            className={cn(
              'text-muted-foreground line-through tabular-nums',
              SIZE_CLASSES[size].compare
            )}
          >
            {formatCurrency(compareAtPrice, currency)}
          </span>
          {showDiscountBadge ? (
            <Badge variant="destructive" className="text-[11px] px-1.5 py-0">
              {discountPct}% OFF
            </Badge>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
