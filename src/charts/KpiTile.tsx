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
      className={cx(
        'flex min-w-0 flex-1 flex-col gap-1 rounded-[12px] bg-[color:var(--panel2)] px-3 py-2.5',
        className,
      )}
      {...rest}
    >
      <span data-jk-part="label" className="truncate text-[12px] text-[color:var(--mute)]" title={label}>
        {label}
      </span>
      <span className="flex items-end justify-between gap-2">
        <b data-jk-part="value" className="truncate text-[22px] font-semibold leading-none tracking-[-0.01em] text-ink">
          {shown}
        </b>
        {spark && <Sparkline values={spark} />}
      </span>
      <span
        data-jk-part="delta"
        className="flex h-[15px] items-center gap-0.5 truncate text-[11.5px] text-[color:var(--mute)]"
      >
        {delta !== null ? (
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
    </div>
  );
});
