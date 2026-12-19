import { useRef, useState, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';
import { patternIndex, seriesColor } from './palette';

export interface TooltipRow {
  /** Series name. Left out for single-series charts (the value stands alone, as in the app). */
  label?: ReactNode;
  value: ReactNode;
  /** Series index, for the swatch colour. */
  index?: number;
  /** Colour override. */
  color?: string;
  /** Drawn bold and apart (a total). */
  strong?: boolean;
}

export interface ChartTooltipProps {
  /** Horizontal position in px inside the plot (the hovered point). The bubble sits 70px to its left, like the app. */
  x: number;
  /** Width of the plot in px, to keep the bubble inside it. */
  containerWidth: number;
  /** Date or category line, muted. */
  heading: ReactNode;
  /** Values. */
  rows: TooltipRow[];
  /** Show a pattern mark next to the swatch for each series. */
  patterns?: boolean;
  /** Distance from the top of the plot in px. Default 0, as in the app. */
  top?: number;
  className?: string;
}

const MIN_W = 96;

/**
 * Hover and keyboard tooltip for charts. Not interactive (`pointer-events: none`) and hidden from the accessibility tree: the
 * chart announces the same text through its own live region. Position, border, radius and type match VizCard.jsx.
 */
export function ChartTooltip({ x, containerWidth, heading, rows, patterns, top, className }: ChartTooltipProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(176);
  useIsomorphicLayoutEffect(() => {
    const next = ref.current?.offsetWidth;
    if (next && next !== w) setW(next);
  });
  const left = Math.min(Math.max(0, containerWidth - Math.max(w, MIN_W)), Math.max(0, x - 70));
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-jk="chart-tooltip"
      className={cx('jk-chart-tip', className)}
      style={{ left, top }}
    >
      <div className="text-[color:var(--mute)]">{heading}</div>
      {rows.map((r, i) => (
        <div key={i} className={cx('flex items-center gap-1.5', r.label !== undefined && 'justify-between gap-3')}>
          {r.label !== undefined && (
            <span className="flex items-center gap-1.5 text-ink">
              {r.index !== undefined && (
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 flex-none rounded-[2px]"
                  style={{
                    background: seriesColor(r.index, r.color),
                    outline: patterns && patternIndex(r.index) ? '1px solid var(--panel)' : undefined,
                  }}
                />
              )}
              {r.label}
            </span>
          )}
          <b className={cx('text-ink', r.strong ? 'font-bold' : r.label !== undefined && 'font-semibold')}>{r.value}</b>
        </div>
      ))}
    </div>
  );
}
