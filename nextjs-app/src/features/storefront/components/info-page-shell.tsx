import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/shared/ui/button';

export interface InfoSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
}

export interface InfoPageShellProps {
  readonly title: string;
  readonly summary: string;
  readonly updatedAt?: string;
  readonly sections: readonly InfoSection[];
  readonly extra?: ReactNode;
}

export function InfoPageShell({
  title,
  summary,
  updatedAt,
  sections,
  extra,
}: InfoPageShellProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <Button asChild variant="ghost" size="sm" className="-ml-2 mb-6 text-muted-foreground">
        <Link href="/">
          <ArrowLeft className="size-4" />
          Back to Marketplace
        </Link>
      </Button>

      <header className="space-y-4 border-b border-border pb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {title}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
          {summary}
        </p>
        {updatedAt ? (
          <p className="text-xs text-muted-foreground">Last updated {updatedAt}</p>
        ) : null}
      </header>

      <div className="mt-10 space-y-10">
        {sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              {section.heading}
            </h2>
            <div className="space-y-3 text-sm leading-7 text-muted-foreground sm:text-base">
              {section.paragraphs.map((paragraph, idx) => (
                <p key={idx} className="max-w-[70ch]">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        ))}

        {extra}
      </div>
    </div>
  );
}
