import { cx } from '../../internal/cx';
import { fmtTime, type TimeFormatOptions } from './format';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** A meeting row. */
export interface MeetingEvent {
  id: string;
  title: string;
  /** Start, epoch ms. */
  start: number;
  /** End, epoch ms. */
  end: number;
  /** Video link, shown as Join on the first row. */
  join?: string | null;
  /** Attendee names (the first two show when there is no prep line). */
  attendees?: string[];
  label?: string;
  kind?: string;
}

export interface MeetingsLabels {
  /** Default "No more meetings today." */
  empty?: string;
  /** End line. Default "to {time}". */
  to?: (time: string) => string;
  /** Default "Join". */
  join?: string;
}

export interface MeetingsProps extends WidgetStateProps, TimeFormatOptions {
  /** Upcoming meetings, in order. */
  events: MeetingEvent[];
  /** Prep lines by event id or title (the recipe's AI sections). */
  preps?: Record<string, string>;
  /** Current time in ms (the accent bar marks meetings within the hour). Default `Date.now()`. */
  now?: number;
  /** Called with the join link. */
  onJoin?: (url: string, event: MeetingEvent) => void;
  /** Copy. */
  labels?: MeetingsLabels;
}

/** Upcoming meetings with a Join button on the next one (renderers/index.jsx:35-62). */
export function Meetings({ events, preps = {}, now: nowProp, onJoin, labels, locale, timeZone, ...st }: MeetingsProps) {
  const empty = widgetStateBody(st, !events.length, labels?.empty ?? 'No more meetings today.', 'meetings');
  if (empty) return empty;
  const now = nowProp ?? Date.now();
  const tf = { locale, timeZone };
  return (
    <ul data-jk="widget-meetings" data-state="ready" className={cx('m-0 list-none p-0', st.className)}>
      {events.map((e, i) => {
        const soon = e.start - now < 3600000;
        const sub = preps[e.id] || preps[e.title] || e.attendees?.slice(0, 2).join(', ') || '';
        return (
          <li
            key={e.id}
            data-jk-part="row"
            className="grid grid-cols-[auto_1fr_auto] items-center gap-3 border-t border-[color:var(--pline)] px-4 py-2.5 first:border-t-0"
          >
            <span
              data-soon={soon ? '' : undefined}
              className={cx(
                'border-l-[3px] pl-2.5 text-[20px] font-semibold leading-none text-ink',
                soon ? 'border-[color:var(--acc)]' : 'border-[color:var(--pline)]',
              )}
            >
              {fmtTime(e.start, tf)}
              <small className="mt-1 block text-[12px] font-normal text-[color:var(--mute)]">
                {(labels?.to ?? ((t: string) => `to ${t}`))(fmtTime(e.end, tf))}
              </small>
            </span>
            <span className="min-w-0">
              <b className="block truncate text-[14px] text-ink">{e.title}</b>
              <span className="block truncate text-[12.5px] text-[color:var(--mute)]">{sub}</span>
            </span>
            {i === 0 && e.join && onJoin ? (
              <button
                type="button"
                data-jk-interactive=""
                data-tone="jody"
                data-size="sm"
                className="jk-wbtn focus-ring"
                onClick={() => onJoin(e.join as string, e)}
              >
                {labels?.join ?? 'Join'}
              </button>
            ) : (
              <span />
            )}
          </li>
        );
      })}
    </ul>
  );
}
