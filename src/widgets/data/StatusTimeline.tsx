import type { HTMLAttributes } from 'react';
import { cx } from '../../internal/cx';
import { formatDate } from '../../charts';
import { stateVar, type StateTone } from '../../tokens';

/** A bar or a point on a lane. */
export interface StatusTimelineBar {
  /** Start, epoch ms. */
  start: number;
  /** End, epoch ms. Equal to `start` draws a point (a due date, a milestone). */
  end: number;
  /** Colour by judgement. Default `neutral`. */
  tone?: StateTone;
  /** Short text read with the bar and shown as its tooltip. */
  label?: string;
  /** Share done, 0 to 1: the solid part of the bar; the rest is tinted. */
  progress?: number;
}

/** One row. */
export interface StatusTimelineLane {
  /** Stable id. */
  id: string;
  /** Name of the row. */
  label: string;
  /** Muted text under the name. */
  sub?: string;
  /** What sits on the row. */
  bars: readonly StatusTimelineBar[];
}

export interface StatusTimelineLabels {
  /** Name of the today line. Default "Today". */
  today?: string;
  /** Shown with no lanes. Default "Nothing scheduled." */
  empty?: string;
  /** Joins a start and an end for assistive tech. Default "{start} to {end}". */
  range?: (start: string, end: string) => string;
}

export interface StatusTimelineProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Rows, top to bottom. */
  lanes: readonly StatusTimelineLane[];
  /** Left edge of the axis, epoch ms. */
  start: number;
  /** Right edge of the axis, epoch ms. */
  end: number;
  /** Draws the today line at this time, epoch ms. */
  today?: number;
  /** Accessible name. */
  label: string;
  /** How many dates to write on the axis. Default 4. */
  ticks?: number;
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  /** IANA zone for the dates. Default the runtime's zone. */
  timeZone?: string;
  /** Visible strings. */
  labels?: StatusTimelineLabels;
}

const DAY = 86_400_000;

/**
 * Bars and points on a date axis, one row per thing, coloured by status, with a today line. A bar with `progress`
 * shows the done part solid. Each row is read out with its dates and status text, so position and colour are not the
 * only cues. Bars outside the axis are clipped to it.
 */
export function StatusTimeline({
  lanes,
  start,
  end,
  today,
  label,
  ticks = 4,
  locale,
  timeZone,
  labels,
  className,
  ...rest
}: StatusTimelineProps) {
  if (!lanes.length || !(end > start))
    return (
      <div
        data-jk="status-timeline"
        data-state="empty"
        className={cx('text-[13px] text-[color:var(--mute)]', className)}
        {...rest}
      >
        {labels?.empty ?? 'Nothing scheduled.'}
      </div>
    );
  const span = end - start;
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - start) / span) * 100));
  const style = span > 150 * DAY ? 'monthYear' : 'day';
  const date = (t: number) => formatDate(t, style, { locale, timeZone });
  // ticks at even intervals from the left edge, each label starting at its own mark, so the spacing reads as even
  const n = Math.max(2, Math.floor(ticks));
  const marks = Array.from({ length: n }, (_, i) => start + (span * i) / n);
  const range = labels?.range ?? ((a: string, b: string) => `${a} to ${b}`);
  const showToday = today !== undefined && today >= start && today <= end;
  const todayAt = showToday ? pct(today) : -1;
  // the today marker sits on the axis; it reads to the left of its mark near the right edge
  const todayFlips = todayAt > 78;
  // a date whose label would run into the today marker gives way to it (a label is about a fifth of the axis wide)
  const hidden = (at: number) =>
    showToday && (todayFlips ? at > todayAt - 34 && at <= todayAt : at + 20 > todayAt && at < todayAt + 16);
  return (
    <div data-jk="status-timeline" data-state="ready" className={cx('jk-stl', className)} {...rest}>
      <div aria-hidden className="jk-stl-row">
        <span />
        <div
          data-jk-part="axis"
          className="relative h-[18px] overflow-hidden text-[11px] tabular-nums text-[color:var(--mute)]"
        >
          {marks.map((t, i) => (
            <span
              key={i}
              data-jk-part="tick"
              className="absolute bottom-0 top-0 whitespace-nowrap border-l border-[color:var(--pline)] pl-1 leading-[16px]"
              style={{ left: `${pct(t)}%` }}
            >
              {hidden(pct(t)) ? '' : date(t)}
            </span>
          ))}
          {showToday && (
            <span
              data-jk-part="today-label"
              className="absolute bottom-0 top-0 flex items-center gap-1 whitespace-nowrap font-semibold leading-[16px] text-ink"
              style={{
                left: `${todayAt}%`,
                transform: todayFlips ? 'translateX(-100%)' : undefined,
                flexDirection: todayFlips ? 'row-reverse' : undefined,
              }}
            >
              <i className="block h-[6px] w-[6px] flex-none rounded-full bg-[color:var(--viz-plan)]" />
              {labels?.today ?? 'Today'}
            </span>
          )}
        </div>
      </div>
      <ul aria-label={label} className="relative m-0 flex list-none flex-col gap-[6px] p-0 pt-1">
        {lanes.map((lane) => (
          <li key={lane.id} data-jk-part="lane" className="jk-stl-row">
            <span className="min-w-0 pr-3">
              <span className="line-clamp-2 text-[12.5px] leading-tight text-ink" title={lane.label}>
                {lane.label}
              </span>
              {lane.sub && (
                <span className="block truncate text-[11.5px] leading-tight text-[color:var(--mute)]" title={lane.sub}>
                  {lane.sub}
                </span>
              )}
            </span>
            <div data-jk-part="track" className="relative h-[22px] self-center rounded-[5px] bg-[color:var(--panel2)]">
              {lane.bars.map((b, i) => {
                const tone = b.tone ?? 'neutral';
                const point = b.end <= b.start;
                const said = `${point ? date(b.start) : range(date(b.start), date(b.end))}${b.label ? `, ${b.label}` : ''}`;
                if (point)
                  return (
                    <span
                      key={i}
                      data-jk-part="point"
                      data-tone={tone}
                      title={said}
                      className="absolute top-1/2 h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px]"
                      style={{
                        left: `${pct(b.start)}%`,
                        background: stateVar(tone),
                        boxShadow: '0 0 0 2px var(--panel)',
                      }}
                    >
                      <span className="sr-only">{said}</span>
                    </span>
                  );
                const left = pct(b.start);
                const width = Math.max(0.8, pct(b.end) - left);
                const done = b.progress === undefined ? 1 : Math.min(1, Math.max(0, b.progress));
                return (
                  <span
                    key={i}
                    data-jk-part="bar"
                    data-tone={tone}
                    title={said}
                    className="absolute bottom-[4px] top-[4px] overflow-hidden rounded-[4px]"
                    style={{
                      left: `${left}%`,
                      width: `${width}%`,
                      background: `color-mix(in srgb, ${stateVar(tone)} 32%, var(--panel))`,
                    }}
                  >
                    <span className="block h-full" style={{ width: `${done * 100}%`, background: stateVar(tone) }} />
                    <span className="sr-only">{said}</span>
                  </span>
                );
              })}
            </div>
          </li>
        ))}
        {showToday && (
          <li aria-hidden data-jk-part="today" className="jk-stl-row pointer-events-none absolute inset-0">
            <span />
            <div className="relative">
              <span
                className="absolute bottom-0 top-0 w-0 border-l-[1.5px] border-dashed border-[color:var(--viz-plan)]"
                style={{ left: `${pct(today)}%` }}
              />
            </div>
          </li>
        )}
      </ul>
    </div>
  );
}
