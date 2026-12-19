// Shared renderer parts, ported from jody-app widgets/renderers/parts.jsx. SafeText draws a tiny Markdown subset
// (bold, italic, links, line breaks) as React nodes: model text never becomes HTML. Links are buttons that call
// `onOpenLink`; unsafe URLs render as their label only.
import { type ReactNode } from 'react';
import { cx } from '../../internal/cx';
import { domainOf, safeUrl } from './format';

const TOKEN = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g;

function inline(text: unknown, keyBase: string | number, onOpenLink?: (url: string) => void): ReactNode[] {
  const out: ReactNode[] = [];
  const s = String(text ?? '');
  const re = new RegExp(TOKEN.source, 'g');
  let last = 0;
  let k = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const t = m[0];
    if (t.startsWith('**')) out.push(<strong key={`${keyBase}-${k++}`}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith('[')) {
      const parts = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t);
      const label = parts?.[1] ?? t;
      const u = safeUrl(parts?.[2]);
      out.push(
        u ? (
          <button
            key={`${keyBase}-${k++}`}
            type="button"
            data-jk-interactive=""
            onClick={() => onOpenLink?.(u)}
            className="focus-ring text-jody hover:underline"
            title={u}
          >
            {label} <span className="text-ink-4">({domainOf(u)})</span>
          </button>
        ) : (
          label
        ),
      );
    } else out.push(<em key={`${keyBase}-${k++}`}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

export interface SafeTextProps {
  /** The text, with `**bold**`, `*italic*` and `[label](url)`. */
  text: unknown;
  /** Block mode: one paragraph per line, `- ` and `* ` lines become bullets. */
  block?: boolean;
  /** Called with a safe URL when a link is pressed. */
  onOpenLink?: (url: string) => void;
}

/** Model text as React nodes (parts.jsx:16-40). Never inserts HTML. */
export function SafeText({ text, block = false, onOpenLink }: SafeTextProps) {
  if (!block) return <>{inline(text, 'i', onOpenLink)}</>;
  const lines = String(text ?? '')
    .split(/\n+/)
    .filter(Boolean);
  return (
    <div className="space-y-1.5">
      {lines.map((l, i) =>
        /^[-*] /.test(l) ? (
          <div key={i} className="pl-3 before:-ml-3 before:mr-1.5 before:content-['•']">
            {inline(l.slice(2), i, onOpenLink)}
          </div>
        ) : (
          <p key={i} className="m-0">
            {inline(l, i, onOpenLink)}
          </p>
        ),
      )}
    </div>
  );
}

export interface WidgetEmptyProps {
  /** The message. */
  text: ReactNode;
  /** Extra classes, merged last. */
  className?: string;
}

/** A widget's empty line (parts.jsx:42-44): centred 13px muted text. */
export function WidgetEmpty({ text, className }: WidgetEmptyProps) {
  return (
    <div
      data-jk="widget-empty"
      className={cx(
        'grid h-full min-h-[80px] place-items-center px-6 pb-4 text-center text-[13px] text-ink-3',
        className,
      )}
    >
      {text}
    </div>
  );
}

export interface WidgetRowProps {
  /** Bold first line. */
  title: ReactNode;
  /** Muted second line. */
  meta?: ReactNode;
  /** Up to two muted lines of model text (SafeText inline). */
  sub?: string;
  /** Leading icon. */
  icon?: ReactNode;
  /** Makes the row a button. */
  onClick?: () => void;
  /** Called with a link inside `sub`. */
  onOpenLink?: (url: string) => void;
  /** Bolder title. */
  bold?: boolean;
  /** Trailing content. */
  children?: ReactNode;
}

/** A list widget row (parts.jsx:46-63). Clickable when `onClick` is given. */
export function WidgetRow({ title, meta, sub, icon, onClick, onOpenLink, bold, children }: WidgetRowProps) {
  const body = (
    <>
      {icon && <span className="mt-0.5 text-ink-3">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className={cx('block truncate text-[14px] text-ink', bold ? 'font-bold' : 'font-semibold')}>{title}</span>
        {meta && <span className="block truncate text-[12.5px] text-[color:var(--mute)]">{meta}</span>}
        {sub && (
          <span className="mt-0.5 line-clamp-2 block text-[13px] text-[color:var(--mute)]">
            <SafeText text={sub} onOpenLink={onOpenLink} />
          </span>
        )}
      </span>
      {children}
    </>
  );
  return (
    <li data-jk-part="row" className="px-4 py-2.5">
      {onClick ? (
        <button
          type="button"
          data-jk-interactive=""
          onClick={onClick}
          className="focus-ring flex w-full items-start gap-2 text-left hover:opacity-80"
        >
          {body}
        </button>
      ) : (
        <div className="flex items-start gap-2">{body}</div>
      )}
    </li>
  );
}
