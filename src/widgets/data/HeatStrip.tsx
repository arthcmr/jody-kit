import type { CSSProperties, HTMLAttributes } from 'react';
import { cx } from '../../internal/cx';
import { MISSING, formatValue, type ValueUnit } from '../../charts';
import { heatVar, stateVar, type StateTone } from '../../tokens';

/** A cell of a heat strip. */
export interface HeatStripCell {
  /** What the cell stands for, read as its name ("Jan 14"). */
  label: string;
  /** The value. `null` is "no data": an empty, outlined cell. */
  value: number | null;
  /** Colour by judgement on the `status` scale. Default `neutral`. */
  tone?: StateTone;
}

export interface HeatStripLabels {
  /** Low end of the legend. Default "Less". */
  less?: string;
  /** High end of the legend. Default "More". */
  more?: string;
  /** Shown with no cells. Default "No data yet." */
  empty?: string;
}

export interface HeatStripProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Cells, row by row. */
  cells: readonly HeatStripCell[];
  /** Accessible name. */
  label: string;
  /** `sequential` (default) shades by value on one hue; `status` colours each cell by its `tone`. */
  scale?: 'sequential' | 'status';
  /** Cells per row. Default: all in one row (a strip). */
  columns?: number;
  /** Names of the rows of a grid, top to bottom. */
  rowLabels?: readonly string[];
  /** Names of the columns, left to right, written above them. */
  colLabels?: readonly string[];
  /** Value that takes the strongest shade. Default the largest value. */
  max?: number;
  /** Writes each value in its cell (`status` scale only: the shades of the sequential ramp carry no text). */
  showValues?: boolean;
  /** Shows the "Less to More" legend under a sequential strip. Default true. */
  legend?: boolean;
  /** Unit of the values, for the cell names and written values. Default `count`. */
  unit?: ValueUnit;
  /** Currency prefix for `money`. */
  currency?: string | null;
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  /** Visible strings. */
  labels?: HeatStripLabels;
}

/**
 * Cells coloured by value: one row (days of a month, weeks of a quarter) or a small grid (rows by columns). Each cell
 * is named with its label and exact value, so the shades are never the only way to read it. The sequential ramp is
 * `--heat-1` to `--heat-5`; the status scale uses the state tokens.
 */
export function HeatStrip({
  cells,
  label,
  scale = 'sequential',
  columns,
  rowLabels,
  colLabels,
  max,
  showValues = false,
  legend = true,
  unit = 'count',
  currency,
  locale,
  labels,
  className,
  ...rest
}: HeatStripProps) {
  if (!cells.length)
    return (
      <div
        data-jk="heat-strip"
        data-state="empty"
        className={cx('text-[13px] text-[color:var(--mute)]', className)}
        {...rest}
      >
        {labels?.empty ?? 'No data yet.'}
      </div>
    );
  const cols = Math.max(1, Math.floor(columns ?? colLabels?.length ?? cells.length));
  const top = max ?? Math.max(...cells.map((c) => (c.value !== null && Number.isFinite(c.value) ? c.value : 0)), 0);
  const fmtV = (v: number | null, compact: boolean | 'axis' = true) =>
    v === null ? MISSING : formatValue(v, unit, currency ?? null, { locale, compact });
  const grid = cols < cells.length || !!rowLabels?.length;
  const lead = rowLabels?.length ? 'minmax(0, max-content) ' : '';
  const style: CSSProperties = { gridTemplateColumns: `${lead}repeat(${cols}, minmax(0, 1fr))` };
  const rows = Math.ceil(cells.length / cols);
  const text = showValues && scale === 'status';
  return (
    <div data-jk="heat-strip" data-state="ready" data-scale={scale} className={cx('jk-heat', className)} {...rest}>
      {/* one flat list: column names and row names are decoration (each cell's own name says both), cells are the items */}
      <ul aria-label={label} className="m-0 grid list-none gap-[3px] p-0" style={style}>
        {colLabels?.length ? (
          <>
            {rowLabels?.length ? <li aria-hidden /> : null}
            {colLabels.map((c, i) => (
              <li
                key={`c${i}`}
                aria-hidden
                className="line-clamp-2 min-w-0 self-end pb-0.5 text-center text-[11px] leading-tight text-[color:var(--mute)]"
                title={c}
              >
                {c}
              </li>
            ))}
          </>
        ) : null}
        {Array.from({ length: rows }, (_, r) => [
          rowLabels?.length ? (
            <li
              key={`r${r}`}
              aria-hidden
              className="jk-heat-row min-w-0 self-center truncate pr-2 text-[12px] text-ink"
              title={rowLabels[r]}
            >
              {rowLabels[r] ?? ''}
            </li>
          ) : null,
          ...cells.slice(r * cols, r * cols + cols).map((c, i) => {
            const none = c.value === null || !Number.isFinite(c.value);
            const tone = c.tone ?? 'neutral';
            const name = `${rowLabels?.[r] ? `${rowLabels[r]}, ` : ''}${c.label}: ${fmtV(none ? null : c.value, false)}`;
            const bg = none
              ? undefined
              : scale === 'status'
                ? stateVar(tone, text ? 'soft' : 'solid')
                : heatVar(top > 0 ? Math.max(0, c.value as number) / top : 0);
            return (
              <li
                key={`${r}-${i}`}
                data-jk-part="cell"
                data-empty={none ? '' : undefined}
                data-tone={scale === 'status' ? tone : undefined}
                aria-label={name}
                title={name}
                className={cx(
                  'grid min-w-0 place-items-center rounded-[5px] text-[11.5px] font-medium tabular-nums',
                  grid ? 'h-[26px]' : 'h-[28px]',
                  none && 'border border-dashed border-[color:var(--pline)]',
                )}
                style={{ background: bg, color: text && !none ? stateVar(tone, 'ink') : undefined }}
              >
                {text && !none ? <span className="truncate px-1">{fmtV(c.value)}</span> : null}
              </li>
            );
          }),
        ])}
      </ul>
      {scale === 'sequential' && legend && (
        <div
          data-jk-part="legend"
          aria-hidden
          className="mt-2 flex items-center gap-1.5 text-[11px] text-[color:var(--mute)]"
        >
          <span>{labels?.less ?? 'Less'}</span>
          {[0, 0.25, 0.5, 0.75, 1].map((s) => (
            <i key={s} className="block h-[8px] w-[14px] rounded-[2px]" style={{ background: heatVar(s) }} />
          ))}
          <span>{labels?.more ?? 'More'}</span>
          <span className="ml-auto tabular-nums">{fmtV(top)}</span>
        </div>
      )}
    </div>
  );
}
