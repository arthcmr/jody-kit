import { type MouseEvent, type ReactNode } from 'react';
import { cx } from '../internal/cx';

// A little Markdown, drawn as React elements: input never becomes HTML (no innerHTML, no dangerouslySetInnerHTML).
// Port of jody-app newtab/lib/Markdown.jsx: headings, lists, numbered lists, code blocks, quotes, rules, **bold**,
// *italic* and `code`. Added: [label](url) links as anchors, only for http, https and mailto addresses.

/** Returns a safe absolute URL (http, https or mailto) or null. Parsed the way the browser parses it, so tricks like `java\tscript:` fail. */
export function safeMarkdownHref(raw: string): string | null {
  const s = raw.trim();
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'mailto:' ? u.href : null;
  } catch {
    return null;
  }
}

interface InlineOpts {
  onOpenLink?: (url: string, event: MouseEvent<HTMLAnchorElement>) => void;
}

const INLINE_RE = /(\[[^\]\n]{1,300}\]\([^)\s]{1,2048}\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;

function inline(s: string, key: string | number, opts: InlineOpts): ReactNode[] {
  const out: ReactNode[] = [];
  const re = new RegExp(INLINE_RE.source, 'g');
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${m.index}`;
    if (t.startsWith('[')) {
      const close = t.indexOf('](');
      const label = t.slice(1, close);
      const href = safeMarkdownHref(t.slice(close + 2, -1));
      if (href) {
        out.push(
          <a
            key={k}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-jody-ink underline-offset-2 hover:underline"
            onClick={opts.onOpenLink ? (e) => opts.onOpenLink!(href, e) : undefined}
          >
            {label}
          </a>,
        );
      } else out.push(label);
    } else if (t.startsWith('**')) out.push(<strong key={k}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith('`'))
      out.push(
        <code key={k} className="rounded-[5px] bg-[color:var(--panel2)] px-1 py-px font-mono text-[0.9em]">
          {t.slice(1, -1)}
        </code>,
      );
    else out.push(<em key={k}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

export interface MarkdownProps {
  /** The Markdown source. Anything that is not Markdown syntax is shown as plain text. */
  text: string | null | undefined;
  /** Called when a link is clicked, with the safe URL. Call `event.preventDefault()` to handle it yourself. */
  onOpenLink?: (url: string, event: MouseEvent<HTMLAnchorElement>) => void;
  /**
   * Accessibility level of a `#` heading; `##` is one more, and so on (capped at 6). Default 3, so a document inside a
   * card never claims the page's h1 or a panel's h2.
   */
  headingLevel?: number;
  /** Extra class on the wrapper. */
  className?: string;
}

const UL = /^\s*[-*•]\s+/;
const OL = /^\s*\d+[.)]\s+/;

/** Renders a small subset of Markdown as React elements. Never produces HTML from the input. */
export function Markdown({ text, onOpenLink, headingLevel = 3, className }: MarkdownProps) {
  const opts: InlineOpts = { onOpenLink };
  const blocks: ReactNode[] = [];
  const lines = String(text || '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (l.startsWith('```')) {
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i]!.startsWith('```'); i++) code.push(lines[i]!);
      blocks.push(
        <pre
          key={i}
          className="my-2 overflow-x-auto rounded-[10px] bg-[color:var(--panel2)] p-3 font-mono text-[12.5px] leading-relaxed"
        >
          {code.join('\n')}
        </pre>,
      );
    } else if (UL.test(l)) {
      const items: string[] = [];
      for (; i < lines.length && UL.test(lines[i]!); i++) items.push(lines[i]!.replace(UL, ''));
      i--;
      blocks.push(
        <ul key={i} className="my-1.5 list-disc pl-5">
          {items.map((x, j) => (
            <li key={j} className="my-0.5">
              {inline(x, j, opts)}
            </li>
          ))}
        </ul>,
      );
    } else if (OL.test(l)) {
      const items: string[] = [];
      for (; i < lines.length && OL.test(lines[i]!); i++) items.push(lines[i]!.replace(OL, ''));
      i--;
      blocks.push(
        <ol key={i} className="my-1.5 list-decimal pl-5">
          {items.map((x, j) => (
            <li key={j} className="my-0.5">
              {inline(x, j, opts)}
            </li>
          ))}
        </ol>,
      );
    } else if (/^#{1,6}\s/.test(l)) {
      const lv = l.match(/^#+/)![0].length;
      blocks.push(
        <p
          key={i}
          role="heading"
          aria-level={Math.min(6, Math.max(1, Math.round(headingLevel)) + lv - 1)}
          className={`mb-1 mt-3 font-semibold ${lv === 1 ? 'text-[1.25em]' : lv === 2 ? 'text-[1.1em]' : ''}`}
        >
          {inline(l.replace(/^#+\s/, ''), i, opts)}
        </p>,
      );
    } else if (/^>\s?/.test(l)) {
      const q: string[] = [];
      for (; i < lines.length && /^>\s?/.test(lines[i]!); i++) q.push(lines[i]!.replace(/^>\s?/, ''));
      i--;
      blocks.push(
        <blockquote key={i} className="my-2 border-l-[3px] border-[color:var(--pline)] pl-3 text-[color:var(--mute)]">
          {inline(q.join(' '), i, opts)}
        </blockquote>,
      );
    } else if (/^(-{3,}|\*{3,})\s*$/.test(l)) blocks.push(<hr key={i} className="my-3 border-[color:var(--pline)]" />);
    else if (l.trim())
      blocks.push(
        <p key={i} className="my-1.5">
          {inline(l, i, opts)}
        </p>,
      );
  }
  return (
    <div data-jk="markdown" className={cx(className)}>
      {blocks}
    </div>
  );
}
