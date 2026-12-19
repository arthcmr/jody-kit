import { cx } from '../../internal/cx';
import { fmtRel, senderInitials, type TimeFormatOptions } from './format';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** A mail thread. */
export interface InboxThread {
  id: string;
  subject: string;
  /** Sender, optionally with `<address>`. */
  from: string;
  snippet?: string;
  /** Last message, epoch ms. */
  at?: number;
  unread?: boolean;
  url?: string;
}

export interface InboxLabels {
  /** Default "Inbox zero on what matters." */
  empty?: string;
  /** Default "Put on board". */
  putOnBoard?: string;
  /** Default "Reply with Jody". */
  reply?: string;
  /** Between subject and snippet. Default " · ". */
  separator?: string;
}

export interface InboxProps extends WidgetStateProps, TimeFormatOptions {
  /** Threads, newest first. */
  threads: InboxThread[];
  /** Short tags by thread id that replace the snippet (the recipe's AI sections). */
  tags?: Record<string, string>;
  /** Current time in ms, for "12m ago". Default `Date.now()`. */
  now?: number;
  /** Called with a thread when its text is pressed. */
  onOpen?: (thread: InboxThread) => void;
  /** "Put on board": the button shows when this is set. */
  onPutOnBoard?: (thread: InboxThread) => void;
  /** "Reply with Jody": the button shows when this is set. */
  onReplyWithJody?: (thread: InboxThread) => void;
  /** Copy. */
  labels?: InboxLabels;
}

/** Mail that matters: avatar, sender, subject and tag, time, and two actions (renderers/index.jsx:64-89). */
export function Inbox({
  threads,
  tags = {},
  now: nowProp,
  onOpen,
  onPutOnBoard,
  onReplyWithJody,
  labels,
  locale,
  timeZone,
  ...st
}: InboxProps) {
  const empty = widgetStateBody(st, !threads.length, labels?.empty ?? 'Inbox zero on what matters.', 'inbox');
  if (empty) return empty;
  const now = nowProp ?? Date.now();
  const sep = labels?.separator ?? ' · ';
  return (
    <ul data-jk="widget-inbox" data-state="ready" className={cx('m-0 list-none p-0', st.className)}>
      {threads.map((t) => {
        const tail = tags[t.id] || t.snippet;
        const text = (
          <>
            <b className={cx('block truncate text-[14px] text-ink', t.unread ? 'font-bold' : 'font-semibold')}>
              {t.from}
            </b>
            <span className="line-clamp-2 block text-[13px] text-[color:var(--mute)]">
              {t.subject}
              {tail ? `${sep}${tail}` : ''}
            </span>
          </>
        );
        return (
          <li
            key={t.id}
            data-jk-part="row"
            data-unread={t.unread ? '' : undefined}
            className="grid grid-cols-[36px_1fr_auto] items-start gap-2.5 border-t border-[color:var(--pline)] px-4 py-2.5 first:border-t-0"
          >
            <span
              aria-hidden
              className="grid h-9 w-9 place-items-center rounded-full bg-[color:var(--acc-soft)] text-[13px] font-semibold text-[color:var(--acc-ink)]"
            >
              {senderInitials(t.from)}
            </span>
            {onOpen ? (
              <button
                type="button"
                data-jk-interactive=""
                onClick={() => onOpen(t)}
                className="focus-ring min-w-0 text-left"
              >
                {text}
              </button>
            ) : (
              <div className="min-w-0">{text}</div>
            )}
            <time className="whitespace-nowrap text-[12px] text-[color:var(--mute)]">
              {t.at ? fmtRel(t.at, now, { locale, timeZone }) : ''}
            </time>
            {(onPutOnBoard || onReplyWithJody) && (
              <div className="col-start-2 col-end-4 flex flex-wrap gap-1.5">
                {onPutOnBoard && (
                  <button
                    type="button"
                    data-jk-interactive=""
                    className="jk-wmini focus-ring"
                    onClick={() => onPutOnBoard(t)}
                  >
                    {labels?.putOnBoard ?? 'Put on board'}
                  </button>
                )}
                {onReplyWithJody && (
                  <button
                    type="button"
                    data-jk-interactive=""
                    className="jk-wmini focus-ring"
                    onClick={() => onReplyWithJody(t)}
                  >
                    {labels?.reply ?? 'Reply with Jody'}
                  </button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
