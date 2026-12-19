import { useState, type FormEvent, type ReactNode } from 'react';
import { cx } from '../internal/cx';

/** One line in the status list. */
export interface PopupStatusLine {
  /** Stable id. */
  id: string;
  /** Text, for example "Signed in as sam@example.com". */
  label: string;
  /** Filled dot when true, empty ring when false. */
  ok: boolean;
}

export interface PopupSurfaceLabels {
  /** Wordmark text. */
  logo?: string;
  /** Link that opens the board. */
  openBoard?: string;
  /** Placeholder and accessible name of the ask field. */
  ask?: string;
  /** Pause link text for a host. */
  pause?: (host: string) => string;
  /** Resume link text for a host. */
  resume?: (host: string) => string;
}

export interface PopupSurfaceProps {
  /** Status lines under the header (signed in, model key, synced). */
  status: ReadonlyArray<PopupStatusLine>;
  /** The "Open board" link was pressed. */
  onOpenBoard?: () => void;
  /** A question was submitted with Enter. */
  onAsk?: (text: string) => void;
  /** Question text (controlled). Leave out for an uncontrolled field. */
  question?: string;
  /** Called as the question changes. */
  onQuestionChange?: (text: string) => void;
  /** Disables the field and shows it as busy while an answer streams in. */
  asking?: boolean;
  /** Answer text, streamed in by the app. */
  reply?: ReactNode;
  /** Host of the current tab. The pause link shows only when this is set. */
  host?: string;
  /** Jody is paused on `host`. */
  paused?: boolean;
  /** The pause or resume link was pressed. */
  onTogglePause?: () => void;
  /** Visible strings. */
  labels?: PopupSurfaceLabels;
  /**
   * Accent of the popup. Default 'orange', as the app's popup (popup.css draws its links, dots and focus in Jody
   * orange whatever the board's accent); 'inherit' takes the page's.
   */
  accent?: 'orange' | 'inherit';
  /** Extra classes on the root. */
  className?: string;
}

/**
 * The toolbar popup (jody-app `popup/index.jsx`): 300px wide, wordmark and "Open board", three status lines, a quick-ask
 * field with the answer below, and a pause link for the current site. Orange accent by default, as the app's popup.
 */
export function PopupSurface({
  status,
  onOpenBoard,
  onAsk,
  question,
  onQuestionChange,
  asking,
  reply,
  host,
  paused,
  onTogglePause,
  labels,
  accent = 'orange',
  className,
}: PopupSurfaceProps) {
  const [inner, setInner] = useState('');
  const q = question ?? inner;
  const ask = labels?.ask ?? 'Ask Jody';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) onAsk?.(q.trim());
  };
  const link = 'focus-ring cursor-pointer border-0 bg-transparent p-0 text-jody-ink hover:underline';
  return (
    <div
      data-jk="popup-surface"
      data-accent={accent === 'orange' ? 'orange' : undefined}
      className={cx('w-[300px] max-w-full bg-paper px-3.5 pb-3.5 pt-3 text-[13px] leading-[1.4] text-ink', className)}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="font-logo text-[22px] leading-none text-ink">{labels?.logo ?? 'jody'}</span>
        <button type="button" className={cx(link, 'text-[13px]')} onClick={onOpenBoard}>
          {labels?.openBoard ?? 'Open board'}
        </button>
      </div>
      <ul data-jk-part="status" className="m-0 mb-2.5 list-none p-0 text-[12px] text-ink-3">
        {status.map((s) => (
          <li key={s.id} data-ok={s.ok ? 'true' : 'false'} className={s.ok ? 'text-ink-2' : undefined}>
            <span aria-hidden="true" className={cx('mr-1', s.ok && 'text-jody')}>
              {s.ok ? '●' : '○'}
            </span>
            {s.label}
          </li>
        ))}
      </ul>
      <form onSubmit={submit}>
        <input
          aria-label={ask}
          placeholder={ask}
          value={q}
          disabled={asking}
          aria-busy={asking || undefined}
          autoFocus
          onChange={(e) => {
            setInner(e.target.value);
            onQuestionChange?.(e.target.value);
          }}
          className="box-border w-full rounded-[10px] border border-line bg-paper-2 px-2.5 py-2 text-[13px] text-ink outline-none focus:border-jody focus-visible:ring-2 focus-visible:ring-focus"
        />
      </form>
      {reply ? (
        <div
          data-jk-part="reply"
          role="status"
          aria-live="polite"
          className="my-2.5 max-h-[220px] overflow-auto whitespace-pre-wrap text-ink"
        >
          {reply}
        </div>
      ) : null}
      {host ? (
        <button type="button" className={cx(link, 'mt-2.5 block text-[12px]')} onClick={onTogglePause}>
          {paused
            ? (labels?.resume?.(host) ?? `Resume Jody on ${host}`)
            : (labels?.pause?.(host) ?? `Pause Jody on ${host}`)}
        </button>
      ) : null}
    </div>
  );
}
