import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { cx } from '../internal/cx';
import { formatValue, type ValueUnit } from './core/format';
import { resolveLabels, type ChartLabels } from './labels';
import { Sparkline } from './Sparkline';

export interface KpiTileProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Name of the number, for example "Revenue, last month". */
  label: string;
  /** The number. `null` shows an en dash. */
  value: number | null | undefined;
  /** Replaces the formatted value (for example "$48.2K"). */
  display?: ReactNode;
  /** What the number is. Default `count`. */
  unit?: ValueUnit;
  /** Currency prefix for `money`. */
  currency?: string | null;
  /** The previous period's number. With it the tile shows the change. */
  previous?: number | null;
  /** Name of the period for the change line: "month" gives "vs previous month". */
  period?: string;
  /** Line shown instead of the change when there is none, for example "Jan 26" or "3 of 10". */
  note?: ReactNode;
  /** Values for the small trend line. */
  spark?: readonly number[] | null;
  /** `tile` (default) sits on the inner grey tile; `plain` has no fill and no padding, for a card whose one job is this number. */
  variant?: 'tile' | 'plain';
  /** Size of the number: `md` (default, 22 px), `lg` (`text-figure-sm`) or `xl` (`text-figure`, the headline of a card). */
  size?: 'md' | 'lg' | 'xl';
  /**
   * Replaces the computed change line, for example with a direction-aware `DeltaChip`; `note` then shows after it.
   * `false` leaves the line out.
   */
  delta?: ReactNode;
  /** Trend line width in px. Default 64. */
  sparkWidth?: number;
  /** Trend line height in px. Default 20. */
  sparkHeight?: number;
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  labels?: Partial<ChartLabels>;
}

/**
 * Key number tile. Port of VizCard `Kpi`: label, big value, optional sparkline, and a change line with an arrow. The arrow is
 * the same muted colour either way: direction is not colour coded. A percentage changes by points (`pts`), not by a percent
 * of itself.
 */
export const KpiTile = forwardRef<HTMLDivElement, KpiTileProps>(function KpiTile(
  {
    label,
    value,
    display,
    unit = 'count',
    currency,
    previous,
    period,
    note,
    spark,
    variant = 'tile',
    size = 'md',
    delta: deltaSlot,
    sparkWidth,
    sparkHeight,
    locale,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const l = resolveLabels(labels);
  const pts = unit === 'percent';
  const delta =
    previous !== undefined && previous !== null && value !== null && value !== undefined && (pts || previous !== 0)
      ? pts
        ? value - previous
        : ((value - previous) / Math.abs(previous)) * 100
      : null;
  const shown = display ?? formatValue(value, unit, currency, { locale });
  return (
    <div
      ref={ref}
      data-jk="kpi-tile"
      data-variant={variant === 'tile' ? undefined : variant}
      data-size={size === 'md' ? undefined : size}
      className={cx(
        variant === 'tile'
          ? 'flex min-w-0 flex-1 flex-col gap-1 rounded-[12px] bg-[color:var(--panel2)] px-3 py-2.5'
          : 'flex min-w-0 flex-1 flex-col gap-1.5',
        className,
      )}
      {...rest}
    >
      <span data-jk-part="label" className="truncate text-[12px] text-[color:var(--mute)]" title={label}>
        {label}
      </span>
      <span className="flex items-end justify-between gap-2">
        <b
          data-jk-part="value"
          title={size !== 'md' && typeof shown === 'string' ? shown : undefined}
          className={
            size === 'md'
              ? 'truncate text-[22px] font-semibold leading-none tracking-[-0.01em] text-ink'
              : cx('truncate tabular-nums text-ink', size === 'xl' ? 'text-figure' : 'text-figure-sm')
          }
        >
          {shown}
        </b>
        {spark &&
          (sparkWidth === undefined && sparkHeight === undefined ? (
            <Sparkline values={spark} />
          ) : (
            <Sparkline values={spark} width={sparkWidth} height={sparkHeight} />
          ))}
      </span>
      {deltaSlot === false ? null : (
        <span
          data-jk-part="delta"
          className={
            deltaSlot == null
              ? 'flex h-[15px] items-center gap-0.5 truncate text-[11.5px] text-[color:var(--mute)]'
              : 'flex min-h-[15px] flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[color:var(--mute)]'
          }
        >
          {deltaSlot != null ? (
            <>
              {deltaSlot}
              {note}
            </>
          ) : delta !== null ? (
            <>
              {delta >= 0 ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />}
              {l.vsPrevious(
                `${new Intl.NumberFormat(locale ?? 'en-US', { maximumFractionDigits: Math.abs(delta) >= 100 ? 0 : 1, minimumFractionDigits: Math.abs(delta) >= 100 ? 0 : 1 }).format(Math.abs(delta))}${pts ? ' pts' : '%'}`,
                period ?? 'period',
              )}
            </>
          ) : (
            note
          )}
        </span>
      )}
    </div>
  );
});
