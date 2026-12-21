import { Badge } from '@/shared/ui/badge';
import { cn } from '@/shared/lib/utils';

export type StatusTone =
  | 'neutral'
  | 'info'
  | 'success'
  | 'warning'
  | 'danger';

const STATUS_TONE_MAP: Record<string, StatusTone> = {
  // Orders
  pending: 'warning',
  confirmed: 'info',
  processing: 'info',
  packed: 'info',
  shipped: 'info',
  delivered: 'success',
  cancelled: 'danger',
  return_requested: 'warning',
  return_approved: 'info',
  return_rejected: 'danger',
  refunded: 'neutral',
  // Vendors / Users / Members / Products
  active: 'success',
  published: 'success',
  approved: 'success',
  received: 'success',
  completed: 'success',
  draft: 'neutral',
  invited: 'warning',
  ordered: 'info',
  in_transit: 'info',
  partially_received: 'warning',
  suspended: 'danger',
  flagged: 'warning',
  removed: 'danger',
  rejected: 'danger',
  archived: 'neutral',
  deleted: 'danger',
};

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'border-border bg-muted text-muted-foreground',
  info: 'border-primary/25 bg-primary/10 text-primary',
  success: 'border-chart-2/30 bg-chart-2/15 text-foreground',
  warning: 'border-chart-4/35 bg-chart-4/15 text-foreground',
  danger: 'border-destructive/30 bg-destructive/10 text-destructive',
};

function formatStatusLabel(status: string): string {
  return status
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export interface StatusBadgeProps {
  readonly status: string;
  readonly label?: string;
  readonly tone?: StatusTone;
  readonly className?: string;
}

export function StatusBadge({
  status,
  label,
  tone,
  className,
}: StatusBadgeProps) {
  const normalized = status.toLowerCase();
  const resolvedTone = tone ?? STATUS_TONE_MAP[normalized] ?? 'neutral';

  return (
    <Badge
      variant="outline"
      className={cn('font-medium', TONE_CLASSES[resolvedTone], className)}
    >
      {label ?? formatStatusLabel(status)}
    </Badge>
  );
}
