import type { HTMLAttributes } from 'react';
import { cx } from '../../internal/cx';
import { formatDate } from '../../charts';
import { stateVar, type StateTone } from '../../tokens';
import { dayStartIn, wallClock, zoneOffset } from '../../internal/zone';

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
  /** Most marks to write on the axis. Default 4. The marks fall on whole hours (an axis under two days), days or weeks,
   * or months, in the axis's zone. */
  ticks?: number;
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  /** IANA zone for the dates. Default the runtime's zone. */
  timeZone?: string;
  /** Visible strings. */
  labels?: StatusTimelineLabels;
}

const HOUR = 3_600_000;
const DAY = 86_400_000;
/** Narrowest a bar is drawn, in px, so a bar of a few hours on a quarter still shows. */
const MIN_BAR_PX = 6;

/** What the axis marks: hours (under two days), days and weeks, or months. */
export type TimelineTickUnit = 'hour' | 'day' | 'month';

/**
 * Where an axis from `start` to `end` puts its marks: at most `want`, on round boundaries in the zone (whole hours
 * under two days, then local midnights a day, two days or a week apart, then the first of the month). Pure; exported
 * for tests.
 */
export function timelineTicks(
  start: number,
  end: number,
  want = 4,
  timeZone?: string,
): { unit: TimelineTickUnit; at: number[] } {
  const span = end - start;
  const n = Math.max(2, Math.floor(want));
  if (!(span > 0)) return { unit: 'day', at: [] };
  const pick = (steps: number[], size: number) => steps.find((k) => span / (k * size) <= n) ?? steps[steps.length - 1]!;
  if (span < 2 * DAY) {
    const k = pick([1, 2, 3, 4, 6, 12], HOUR) * HOUR;
    const o = zoneOffset(start, timeZone);
    const out: number[] = [];
    for (let t = Math.ceil((start + o) / k) * k - o; t < end; t += k) out.push(t);
    return { unit: 'hour', at: out };
  }
  if (span < 120 * DAY) {
    const k = pick([1, 2, 7, 14, 28], DAY);
    let t = dayStartIn(start, timeZone);
    if (t < start) t = dayStartIn(t + DAY + 2 * HOUR, timeZone);
    const out: number[] = [];
    // a day apart in wall-clock terms: noon of the next day, back to its midnight, so a change of offset never drifts
    for (; t < end; t = dayStartIn(t + k * DAY + 12 * HOUR, timeZone)) out.push(t);
    return { unit: 'day', at: out };
  }
  const k = pick([1, 2, 3, 6, 12], 30.44 * DAY);
  const w = wallClock(start, timeZone);
  const out: number[] = [];
  for (let m = 0; m < 600; m += 1) {
    const utc = Date.UTC(w.y, w.mo - 1 + m, 1);
    const t = utc - zoneOffset(utc, timeZone);
    if (t >= end) break;
    if (t >= start && (w.mo - 1 + m) % k === 0) out.push(t);
  }
  return { unit: 'month', at: out };
}

/**
 * Bars and points on a date axis, one row per thing, coloured by status, with a today line. A bar with `progress`
 * shows the done part solid. Each row is read out with its dates and status text, so position and colour are not the
 * only cues. Bars outside the axis are clipped to it, and the done part of a clipped bar is what is done inside the
 * axis. A bar is never narrower than a few px. Under two days the axis marks hours; a lane's name is one line, in full
 * in its tooltip.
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
  const o = { locale, timeZone };
  const style = span > 150 * DAY ? 'monthYear' : 'day';
  const hourText = (t: number) =>
    new Intl.DateTimeFormat(locale ?? 'en-US', { hour: 'numeric', minute: '2-digit', timeZone }).format(t);
  // what a bar or a point is read as: with its time when the axis is under two days
  const date = (t: number) => (span < 2 * DAY ? `${formatDate(t, 'day', o)}, ${hourText(t)}` : formatDate(t, style, o));
  // marks on round hours, days or months; each label starts at its own mark, and one too close to the right edge to
  // be read is left out (its mark stays)
  const axis = timelineTicks(start, end, ticks, timeZone);
  const marks = axis.at;
  const tickText = (t: number): string => {
    if (axis.unit === 'hour') {
      const midnight = dayStartIn(t, timeZone) === t;
      return midnight
        ? formatDate(t, 'day', o)
        : new Intl.DateTimeFormat(locale ?? 'en-US', { hour: 'numeric', timeZone }).format(t);
    }
    if (axis.unit === 'month')
      return new Intl.DateTimeFormat(locale ?? 'en-US', {
        month: 'short',
        year: span > 300 * DAY ? 'numeric' : undefined,
        timeZone,
      }).format(t);
    return formatDate(t, 'day', o);
  };
  const tooClose = (at: number) => at > (axis.unit === 'hour' ? 90 : 84);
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
              {hidden(pct(t)) || tooClose(pct(t)) ? '' : tickText(t)}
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
              <span className="block truncate text-[12.5px] leading-tight text-ink" title={lane.label}>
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
                const width = pct(b.end) - left;
                // the done part is a point in time: a bar cut at the axis start shows only what is done inside the axis
                const share = b.progress === undefined ? 1 : Math.min(1, Math.max(0, b.progress));
                const from = Math.max(start, b.start);
                const to = Math.min(end, b.end);
                const doneAt = b.start + share * (b.end - b.start);
                const done = to > from ? Math.min(1, Math.max(0, (doneAt - from) / (to - from))) : share;
                return (
                  <span
                    key={i}
                    data-jk-part="bar"
                    data-tone={tone}
                    title={said}
                    className="absolute bottom-[4px] top-[4px] overflow-hidden rounded-[4px]"
                    style={{
                      left: `min(${left}%, calc(100% - ${MIN_BAR_PX}px))`,
                      width: `${width}%`,
                      minWidth: MIN_BAR_PX,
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
