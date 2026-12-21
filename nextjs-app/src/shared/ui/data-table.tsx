'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';

import type { PaginationMeta } from '@/shared/http/paged';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { EmptyState } from '@/shared/ui/empty-state';
import { cn } from '@/shared/lib/utils';

const URL_QUERY_PARSERS = {
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
};

const SEARCH_DEBOUNCE_MS = 300;

interface DataTableUrlSearchProps {
  readonly placeholder: string;
}

function DataTableUrlSearch({ placeholder }: DataTableUrlSearchProps) {
  const [queryState, setQueryState] = useQueryStates(URL_QUERY_PARSERS, {
    shallow: false,
  });
  const [draft, setDraft] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const inputValue = draft ?? queryState.q;

  const handleChange = (value: string): void => {
    setDraft(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void setQueryState({ q: value.trim() || null, page: 1 }).then(() => {
        setDraft(null);
      });
    }, SEARCH_DEBOUNCE_MS);
  };

  return (
    <div className="relative w-full sm:max-w-xs">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={inputValue}
        onChange={(event) => handleChange(event.target.value)}
        placeholder={placeholder}
        className="pl-9"
      />
    </div>
  );
}

interface DataTableUrlPaginationProps {
  readonly meta: PaginationMeta;
}

function DataTableUrlPagination({ meta }: DataTableUrlPaginationProps) {
  const [queryState, setQueryState] = useQueryStates(URL_QUERY_PARSERS, {
    shallow: false,
  });

  const currentPage = meta.page || queryState.page;
  const totalPages = meta.totalPages;

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
      <span>
        Page {currentPage} of {totalPages} ({meta.total} total)
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => {
            void setQueryState({ page: Math.max(1, currentPage - 1) });
          }}
        >
          <ChevronLeft className="size-4" />
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => {
            void setQueryState({
              page: Math.min(totalPages, currentPage + 1),
            });
          }}
        >
          Next
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}

export interface DataTableProps<TData, TValue = unknown> {
  readonly columns: ColumnDef<TData, TValue>[];
  readonly data: readonly TData[];
  readonly meta?: PaginationMeta;
  readonly searchPlaceholder?: string;
  readonly enableUrlSearch?: boolean;
  readonly enableUrlPagination?: boolean;
  readonly toolbar?: ReactNode;
  readonly emptyTitle?: string;
  readonly emptyDescription?: string;
  readonly className?: string;
}

export function DataTable<TData, TValue = unknown>({
  columns,
  data,
  meta,
  searchPlaceholder = 'Search...',
  enableUrlSearch = false,
  enableUrlPagination = false,
  toolbar,
  emptyTitle = 'No results found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  className,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>([]);

  // TanStack Table's useReactTable returns mutable references; safe in this client component.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data as TData[],
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className={cn('space-y-4', className)}>
      {enableUrlSearch || toolbar ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {enableUrlSearch ? (
            <DataTableUrlSearch placeholder={searchPlaceholder} />
          ) : (
            <div />
          )}
          {toolbar ? (
            <div className="flex items-center gap-2">{toolbar}</div>
          ) : null}
        </div>
      ) : null}

      {table.getRowModel().rows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() ? 'selected' : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {enableUrlPagination && meta ? (
        <DataTableUrlPagination meta={meta} />
      ) : null}
    </div>
  );
}
