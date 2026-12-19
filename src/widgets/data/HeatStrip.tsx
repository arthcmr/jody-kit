import { useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import { useIsomorphicLayoutEffect } from '../../internal/useEvent';
import { cx } from '../../internal/cx';
import { MISSING, formatValue, type ValueUnit } from '../../charts';
import { heatInkVar, heatVar, stateVar, type StateTone } from '../../tokens';

/** A cell of a heat strip. */
export interface HeatStripCell {
  /** What the cell stands for, read as its name ("Jan 14"). */
  label: string;
  /** The value. `null` is "no data": an empty, outlined cell. */
  value: number | null;
  /** Colour by judgement on the `status` scale. Default `neutral`. */
  tone?: StateTone;
  /** What the cell writes and is read as, instead of its value in the strip's unit: a value in its own unit ("$84K"
   * in a strip of counts) or a short word. The value still sets the shade. */
  text?: string;
}

export interface HeatStripLabels {
  /** Low end of the legend. Default "Less". */
  less?: string;
  /** High end of the legend. Default "More". */
  more?: string;
  /** The values the lightest and the strongest shade stand for, under the legend. Default "{low} to {high}". */
  range?: (low: string, high: string) => string;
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
  /** Value that takes the strongest shade. Shorthand for `domain: [low, max]`. */
  max?: number;
  /**
   * The values the lightest and the strongest shade stand for. Default: the data's own smallest and largest values, so a
   * strip whose values sit close together still shows its pattern (a strip of 5, 6 and 7 is not three dark cells).
   * Pass `[0, max]` when zero is the natural floor and the distance from it is the message.
   */
  domain?: readonly [number, number];
  /**
   * Writes each value (or `text`) in its cell. `true` always; `'auto'` only when the cells are wide enough to hold it
   * (measured against the widest value: narrower, the text hides and the cell's name still says it); `false` never.
   * Default `false`.
   */
  showValues?: boolean | 'auto';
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
 * `--heat-1` to `--heat-5` over the data's own range (or `domain`), and the legend says which values its ends stand
 * for; the status scale uses the state tokens. Values can be written in the cells when they fit (`showValues`).
 */
export function HeatStrip({
  cells,
  label,
  scale = 'sequential',
  columns,
  rowLabels,
  colLabels,
  max,
  domain,
  showValues = false,
  legend = true,
  unit = 'count',
  currency,
  locale,
  labels,
  className,
  ...rest
}: HeatStripProps) {
  // 'auto': measure the strip and write values only when the cells are wide enough for them
  const listRef = useRef<HTMLUListElement>(null);
  const [cellW, setCellW] = useState<number | null>(null);
  const cols0 = Math.max(1, Math.floor(columns ?? colLabels?.length ?? Math.max(1, cells.length)));
  useIsomorphicLayoutEffect(() => {
    const el = listRef.current;
    if (!el || showValues !== 'auto') return;
    const read = () => {
      const w = el.getBoundingClientRect().width;
      const lead = rowLabels?.length ? Math.min(w * 0.4, 9 * 12) : 0;
      if (w > 0) setCellW((w - lead - (cols0 - 1) * 3) / cols0);
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [showValues, cols0, rowLabels?.length]);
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
  const known = cells.flatMap((c) => (c.value !== null && Number.isFinite(c.value) ? [c.value] : []));
  const lo = domain?.[0] ?? (max !== undefined ? Math.min(0, ...known) : known.length ? Math.min(...known) : 0);
  const hi = domain?.[1] ?? max ?? (known.length ? Math.max(...known) : 0);
  // share of the domain: equal values (a flat strip) take the middle shade, not the top one
  const shareOf = (v: number): number => (hi > lo ? (v - lo) / (hi - lo) : hi > 0 ? 0.5 : 0);
  const fmtV = (v: number | null, compact: boolean | 'axis' = true) =>
    v === null ? MISSING : formatValue(v, unit, currency ?? null, { locale, compact });
  const grid = cols < cells.length || !!rowLabels?.length;
  const lead = rowLabels?.length ? 'minmax(0, max-content) ' : '';
  const style: CSSProperties = { gridTemplateColumns: `${lead}repeat(${cols}, minmax(0, 1fr))` };
  const rows = Math.ceil(cells.length / cols);
  // unmeasured (tests, the server) counts as wide enough
  // a value is written when the widest one fits its cell (about 7px a character and a little air)
  const widest = Math.max(1, ...cells.map((c) => (c.text ?? fmtV(c.value)).length));
  const text = showValues === true || (showValues === 'auto' && (cellW === null || cellW >= widest * 7 + 8));
  return (
    <div
      data-jk="heat-strip"
      data-state="ready"
      data-scale={scale}
      data-values={showValues === 'auto' ? 'auto' : undefined}
      className={cx('jk-heat', className)}
      {...rest}
    >
      {/* one flat list: column names and row names are decoration (each cell's own name says both), cells are the items */}
      <ul ref={listRef} aria-label={label} className="m-0 grid list-none gap-[3px] p-0" style={style}>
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
            const said = c.text ?? fmtV(none ? null : c.value, false);
            const name = `${rowLabels?.[r] ? `${rowLabels[r]}, ` : ''}${c.label}: ${said}`;
            const share = none ? 0 : shareOf(c.value as number);
            const status = scale === 'status';
            const bg = none ? undefined : status ? stateVar(tone, text ? 'soft' : 'solid') : heatVar(share);
            const ink = none ? undefined : status ? stateVar(tone, 'ink') : heatInkVar(share);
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
                style={{ background: bg, color: text ? ink : undefined }}
              >
                {text && !none ? (
                  <span aria-hidden data-jk-part="value" className="max-w-full truncate px-1">
                    {c.text ?? fmtV(c.value)}
                  </span>
                ) : null}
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
          <span data-jk-part="range" className="ml-auto tabular-nums">
            {(labels?.range ?? ((a: string, b: string) => `${a} to ${b}`))(fmtV(lo), fmtV(hi))}
          </span>
        </div>
      )}
    </div>
  );
}
