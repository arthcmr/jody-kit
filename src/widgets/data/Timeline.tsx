import { cx } from '../../internal/cx';
import { fmtTime, type TimeFormatOptions } from './format';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** A calendar event on the timeline. */
export interface TimelineEvent {
  id: string;
  title: string;
  /** Start, epoch ms. */
  start: number;
  /** End, epoch ms. */
  end: number;
  kind?: string;
  label?: string;
}

export interface TimelineLabels {
  /** Default "Clear day." */
  empty?: string;
  /** Name of the now line. Default "Now". */
  now?: string;
}

export interface TimelineProps extends WidgetStateProps, TimeFormatOptions {
  /** Today's events. */
  events: TimelineEvent[];
  /** Current time in ms. Default `Date.now()` at render. */
  now?: number;
  /** Copy. */
  labels?: TimelineLabels;
}

const HOUR = 3600000;
const SPAN = 8 * HOUR;

/**
 * An 8 hour day strip from the hour before now (renderers/index.jsx:10-33): hour lines every 2 hours, event blocks and
 * a red now line. Not interactive.
 */
export function Timeline({ events, now: nowProp, labels, locale, timeZone, ...st }: TimelineProps) {
  const empty = widgetStateBody(st, !events.length, labels?.empty ?? 'Clear day.', 'timeline');
  if (empty) return empty;
  const now = nowProp ?? Date.now();
  const tf = { locale, timeZone };
  const start = Math.floor((now - HOUR) / HOUR) * HOUR;
  const pct = (t: number) => Math.max(0, Math.min(100, ((t - start) / SPAN) * 100));
  const inWin = events.filter((e) => e.end > start && e.start < start + SPAN);
  return (
    <div
      data-jk="widget-timeline"
      data-state="ready"
      className={cx('relative mx-4 mb-3 mt-1 h-[calc(100%-16px)] min-h-[120px]', st.className)}
    >
      {[0, 2, 4, 6, 8].map((h) => (
        <div
          key={h}
          className="absolute left-0 right-0 border-t border-line/70 text-[10px] text-[color:var(--mute)]"
          style={{ top: `${(h / 8) * 100}%` }}
        >
          <span className="-mt-2 inline-block bg-[color:var(--panel)] pr-1 align-top">
            {fmtTime(start + h * HOUR, tf)}
          </span>
        </div>
      ))}
      {inWin.map((e) => (
        <div
          key={e.id}
          data-jk-part="event"
          className="absolute left-12 right-1 overflow-hidden rounded-md border border-jody/20 bg-jody/10 px-2 py-0.5 text-[12px] text-ink"
          style={{ top: `${pct(e.start)}%`, height: `${Math.max(4, pct(e.end) - pct(e.start))}%` }}
          title={e.title}
        >
          <span className="font-medium">{e.title}</span>{' '}
          <span className="text-[color:var(--mute)]">{fmtTime(e.start, tf)}</span>
        </div>
      ))}
      <div
        role="separator"
        className="absolute left-10 right-0 border-t-2 border-loss"
        style={{ top: `${pct(now)}%` }}
        aria-label={labels?.now ?? 'Now'}
      />
    </div>
  );
}
