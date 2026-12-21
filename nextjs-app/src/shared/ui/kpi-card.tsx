import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { cn } from '@/shared/lib/utils';

export interface KpiCardProps {
  readonly title: string;
  readonly value: string | number;
  readonly subtitle?: string;
  readonly trend?: {
    readonly label: string;
    readonly positive?: boolean;
  };
  readonly icon?: ReactNode;
  readonly className?: string;
}

export function KpiCard({
  title,
  value,
  subtitle,
  trend,
  icon,
  className,
}: KpiCardProps) {
  return (
    <Card className={cn('gap-2 py-5', className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {icon ? (
          <div className="text-muted-foreground [&_svg]:size-4">{icon}</div>
        ) : null}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {value}
        </div>
        {subtitle || trend ? (
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            {trend ? (
              <span
                className={cn(
                  'font-medium',
                  trend.positive === true
                    ? 'text-primary'
                    : trend.positive === false
                      ? 'text-destructive'
                      : 'text-muted-foreground'
                )}
              >
                {trend.label}
              </span>
            ) : null}
            {subtitle ? <span>{subtitle}</span> : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
