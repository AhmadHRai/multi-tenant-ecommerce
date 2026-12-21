'use client';

import type { PaginationMeta } from '@/features/admin/types';
import { Button } from '@/shared/ui/button';

interface AdminPaginationFooterProps {
  readonly meta: PaginationMeta;
  readonly entityLabel: string;
  readonly onPageChange: (nextPage: number) => void;
}

export function AdminPaginationFooter({
  meta,
  entityLabel,
  onPageChange,
}: AdminPaginationFooterProps) {
  if (meta.totalPages <= 1 && meta.page <= 1) return null;

  return (
    <div className="flex items-center justify-between text-sm text-muted-foreground">
      <span>
        Page {meta.page} of {meta.totalPages} ({meta.total} {entityLabel})
      </span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
