import type { ReactNode } from 'react';

interface SafeMarkdownProps {
  readonly content: string;
}

/**
 * Renders basic markdown (headings, bullet lists, bold, inline code, paragraphs)
 * into pure React elements without `dangerouslySetInnerHTML`, eliminating XSS risk.
 */
function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function SafeMarkdown({ content }: SafeMarkdownProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  function flushList(keyBase: number) {
    if (listItems.length === 0) return;
    blocks.push(
      <ul
        key={`list-${keyBase}`}
        className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground"
      >
        {listItems.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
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

    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2).trim());
      return;
    }

    flushList(index);

    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={index} className="pt-2 text-base font-semibold text-foreground">
          {renderInline(line.slice(4))}
        </h4>
      );
      return;
    }
    if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={index} className="pt-2 text-lg font-semibold text-foreground">
          {renderInline(line.slice(3))}
        </h3>
      );
      return;
    }

    blocks.push(
      <p key={index} className="max-w-[70ch] text-sm leading-7 text-muted-foreground">
        {renderInline(line)}
      </p>
    );
  });

  flushList(lines.length);

  if (blocks.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No additional details provided.</p>
    );
  }

  return <div className="space-y-3">{blocks}</div>;
}
