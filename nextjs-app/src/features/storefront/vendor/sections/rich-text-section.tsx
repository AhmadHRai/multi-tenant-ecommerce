import type { ReactNode } from 'react';
import Link from 'next/link';

import type { RichTextConfig } from '@/features/storefront/vendor/types';
import { sanitizeRelativeHref } from '@/features/storefront/vendor/utils';
import { cn } from '@/shared/lib/utils';

export interface RichTextSectionProps {
  readonly title: string | null;
  readonly config: RichTextConfig;
}

const ALIGN_CLASS: Record<RichTextConfig['alignment'], string> = {
  left: 'text-left',
  center: 'text-center mx-auto',
  right: 'text-right ml-auto',
};

const MAX_WIDTH_CLASS: Record<RichTextConfig['maxWidth'], string> = {
  narrow: 'max-w-2xl',
  normal: 'max-w-4xl',
  wide: 'max-w-6xl',
};

const BG_CLASS: Record<RichTextConfig['background'], string> = {
  white: 'bg-card text-card-foreground border-y border-border',
  primary: 'bg-primary text-primary-foreground',
  secondary: 'bg-secondary text-secondary-foreground',
  muted: 'bg-muted text-foreground border-y border-border',
};

/**
 * Renders a strict markdown subset (`**bold**`, `*italic*`, relative `[text](url)` links)
 * as pure React elements — zero raw HTML, zero `dangerouslySetInnerHTML`.
 */
function renderInlineMarkdown(text: string, isPrimaryBg: boolean): ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(\/[^)\s]*\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    const linkMatch = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(part);
    if (linkMatch) {
      const label = linkMatch[1] ?? '';
      const rawHref = linkMatch[2] ?? '';
      const safeHref = sanitizeRelativeHref(rawHref, '');
      if (safeHref) {
        return (
          <Link
            key={idx}
            href={safeHref}
            className={cn(
              'underline underline-offset-4 transition-opacity hover:opacity-80',
              isPrimaryBg ? 'text-primary-foreground' : 'text-primary'
            )}
          >
            {label}
          </Link>
        );
      }
    }
    return <span key={idx}>{part}</span>;
  });
}

export function RichTextSection({ title, config }: RichTextSectionProps) {
  const rawContent = (config.content ?? '').replace(/<[^>]*>/g, '');
  if (!rawContent.trim() && !title) return null;

  const alignment = config.alignment ?? 'left';
  const maxWidth = config.maxWidth ?? 'normal';
  const background = config.background ?? 'white';
  const isPrimaryBg = background === 'primary';

  const lines = rawContent.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  function flushList(keyBase: number) {
    if (listItems.length === 0) return;
    blocks.push(
      <ul
        key={`list-${keyBase}`}
        className={cn(
          'list-disc space-y-1.5 pl-5 text-sm leading-relaxed sm:text-base',
          isPrimaryBg ? 'text-primary-foreground/90' : 'text-muted-foreground',
          alignment === 'center' ? 'inline-block text-left' : ''
        )}
      >
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineMarkdown(item, isPrimaryBg)}</li>
        ))}
      </ul>
    );
    listItems = [];
  }

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (line.length === 0) {
      flushList(index);
      return;
    }

    if (line.startsWith('- ')) {
      listItems.push(line.slice(2).trim());
      return;
    }

    flushList(index);

    if (line.startsWith('### ')) {
      blocks.push(
        <h3 key={index} className="pt-2 text-lg font-semibold tracking-tight">
          {renderInlineMarkdown(line.slice(4), isPrimaryBg)}
        </h3>
      );
      return;
    }

    if (line.startsWith('## ')) {
      blocks.push(
        <h2 key={index} className="pt-2 text-2xl font-bold tracking-tight">
          {renderInlineMarkdown(line.slice(3), isPrimaryBg)}
        </h2>
      );
      return;
    }

    blocks.push(
      <p
        key={index}
        className={cn(
          'text-sm leading-7 sm:text-base',
          isPrimaryBg ? 'text-primary-foreground/90' : 'text-muted-foreground'
        )}
      >
        {renderInlineMarkdown(line, isPrimaryBg)}
      </p>
    );
  });

  flushList(lines.length);

  return (
    <section className={cn('w-full py-12', BG_CLASS[background])}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className={cn('space-y-4', MAX_WIDTH_CLASS[maxWidth], ALIGN_CLASS[alignment])}>
          {title ? (
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {title}
            </h2>
          ) : null}
          <div className="space-y-3">{blocks}</div>
        </div>
      </div>
    </section>
  );
}
