import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';

/** Track height: xs 4px, sm 6px, md 8px, lg 12px. */
export type ProgressSize = 'xs' | 'sm' | 'md' | 'lg';
/** Fill colour: `accent` is Jody blue, `neutral` follows the text colour, `muted` is the quiet chart grey. */
export type ProgressTone = 'accent' | 'ok' | 'warn' | 'loss' | 'viz' | 'neutral' | 'muted';

/** One part of a bar drawn in several parts (`segments`). */
export interface ProgressSegment {
  /** Stable key. Default the index. */
  id?: string;
  /** Size of the part, on the same scale as `max`. Zero, negative and non-finite parts draw nothing. */
  value: number;
  /** Fill colour by tone. Default the bar's `tone`. */
  tone?: ProgressTone;
  /** Fill colour as any CSS colour (a series colour such as `var(--viz-2)`). Wins over `tone`. */
  color?: string;
  /** Name of the part, shown as its tooltip. */
  label?: string;
}

export interface ProgressProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Current value, between 0 and `max`. Out of range values are clamped. With `segments` it defaults to their sum. */
  value?: number;
  /** Draws the fill as several parts side by side, in order (a stacked bar). They share the `max` scale. */
  segments?: readonly ProgressSegment[];
  /** A reference tick on the same scale (a target, a plan, the usual level). It may sit past the fill. */
  marker?: number | null;
  /** Name of the reference tick, shown as its tooltip. */
  markerLabel?: string;
  /** What assistive tech reads as the value, for example "$810K of $1.2M". Default: the `showLabel` text, else the number. */
  valueText?: string;
  /** Value that means complete. Defaults to 100. */
  max?: number;
  /** Track height. Defaults to `sm`. */
  size?: ProgressSize;
  /** Fill colour. Defaults to `accent`. */
  tone?: ProgressTone;
  /** Shows "{value} of {max} done" before the bar, as in the sub-note bar. */
  showLabel?: boolean;
  /** Content after the bar, for example a percentage. */
  trailing?: ReactNode;
  /** Accessible name of the bar. Defaults to "Progress". */
  label?: string;
  /** Visible strings. `done` builds the text for `showLabel`. */
  labels?: { done?: (value: number, max: number) => string };
}

const defaultDone = (v: number, m: number) => `${v} of ${m} done`;

/**
 * Horizontal progress bar. Unifies the sub-note bar, widget progress and passphrase strength. With `segments` it is a
 * stacked bar (parts side by side on one scale) and with `marker` it carries a reference tick, which together make a
 * target bar: booked and committed against plan, this month against the usual.
 */
export const Progress = forwardRef<HTMLDivElement, ProgressProps>(function Progress(
  {
    value,
    segments,
    marker,
    markerLabel,
    valueText,
    max = 100,
    size = 'sm',
    tone = 'accent',
    showLabel = false,
    trailing,
    label = 'Progress',
    labels,
    className,
    ...rest
  },
  ref,
) {
  const safeMax = max > 0 ? max : 1;
  const parts = segments?.filter((p) => Number.isFinite(p.value) && p.value > 0);
  const sum = parts ? parts.reduce((a, p) => a + p.value, 0) : 0;
  const given = value ?? sum;
  const v = Math.min(safeMax, Math.max(0, Number.isFinite(given) ? given : 0));
  const pct = (v / safeMax) * 100;
  const text = (labels?.done ?? defaultDone)(v, safeMax);
  // parts that add up to more than `max` shrink together, so the bar never overflows its track
  const scale = sum > safeMax ? safeMax / sum : 1;
  const hasMarker = marker !== null && marker !== undefined && Number.isFinite(marker);
  const track = (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={v}
      aria-valuetext={valueText ?? (showLabel ? text : undefined)}
      data-segments={parts ? '' : undefined}
      className="jk-progress-track"
    >
      {parts ? (
        <>
          {parts.map((p, i) => (
            <span
              key={p.id ?? i}
              data-jk-part="fill"
              data-tone={p.color ? undefined : p.tone}
              title={p.label}
              className="jk-progress-seg"
              style={{ flexGrow: p.value * scale, background: p.color }}
            />
          ))}
          {safeMax - sum > 0 && <span aria-hidden className="jk-progress-rest" style={{ flexGrow: safeMax - sum }} />}
        </>
      ) : (
        <span data-jk-part="fill" className="jk-progress-fill" style={{ width: `${pct}%` }} />
      )}
    </div>
  );
  return (
    <div
      ref={ref}
      data-jk="progress"
      data-size={size}
      data-tone={tone}
      className={cx('jk-progress flex items-center gap-2', className)}
      {...rest}
    >
      {showLabel && (
        <span data-jk-part="label" className="whitespace-nowrap text-[10.5px] font-semibold leading-none text-ink-2">
          {text}
        </span>
      )}
      {hasMarker ? (
        <div data-jk-part="rail" className="jk-progress-rail">
          {track}
          <span
            data-jk-part="marker"
            title={markerLabel}
            className="jk-progress-marker"
            style={{ left: `${Math.min(100, Math.max(0, ((marker as number) / safeMax) * 100))}%` }}
          />
        </div>
      ) : (
        track
      )}
      {trailing != null && (
        <span data-jk-part="trailing" className="text-[12.5px] tabular-nums text-[color:var(--mute)]">
          {trailing}
        </span>
      )}
    </div>
  );
});
