'use client';

import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';

import { Button } from '@/shared/ui/button';

export default function DashboardError({
  error,
  reset,
}: {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </div>
      <h1 className="text-xl font-bold tracking-tight text-foreground">
        Unable to load merchant dashboard
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        An unexpected error occurred while loading this workspace view.
        {error.digest ? ` (Ref: ${error.digest})` : ''}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button type="button" onClick={reset} className="gap-2">
          <RefreshCw className="size-4" />
          Try again
        </Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard">Dashboard overview</Link>
        </Button>
      </div>
    </div>
  );
}
