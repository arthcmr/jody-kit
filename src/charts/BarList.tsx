import { useMemo, useState } from 'react';
import { cx } from '../internal/cx';
import { formatValue } from './core/format';
import { ChartFrame } from './ChartFrame';
import { ChartTable } from './ChartTable';
import { resolveLabels } from './labels';
import { useChartNav } from './useChartNav';
import type { ChartBaseProps } from './types';

export interface BarListItem {
  label: string;
  value: number;
  /** Rows behind the value; shown in the row tooltip as "(n rows)". */
  rows?: number;
  /** Drawn in the muted colour (the folded "Other" bar). */
  other?: boolean;
}

export interface BarListProps extends ChartBaseProps {
  /** Items, drawn in the order given (the app sorts them largest first). */
  items: BarListItem[];
  /** Width of the label column. Default 132 (less on narrow charts). */
  labelWidth?: number;
  /** Width of the value column. Default 72 (less on narrow charts). */
  valueWidth?: number;
}

const GAP = 16;

/**
 * Ranked bars as HTML and CSS, not SVG. Port of VizCard `BarChart`: 22px rows, label right-aligned, a 14px track whose bar is
 * `max(1.5, v / max * 100)%` wide with `0 4px 4px 0` corners, value in muted tabular figures, hover background, native `title`
 * with the exact value. Narrow charts shrink the label and value columns so the track never collapses. Negative values draw
 * the minimum width, as in the app.
 */
export function BarList({
  items,
  label,
  title,
  width,
  unit = 'count',
  currency,
  locale,
  loading,
  showTable,
  labels,
  labelWidth = 132,
  valueWidth = 72,
  className,
}: BarListProps) {
  const l = resolveLabels(labels);
  const nav = useChartNav(items.length);
  const [hover, setHover] = useState<number | null>(null);
  const active = nav.active ?? hover;
  const max = useMemo(() => Math.max(...items.map((b) => b.value), 0) || 1, [items]);
  const fmt = (v: number, compact = true) => formatValue(v, unit, currency, { locale, compact });
  const top = items[0];
  const summary = top
    ? l.summary(label, `${items.length} items, largest ${top.label} ${fmt(top.value, false)}`)
    : label;
  const table = (
    <ChartTable
      caption={l.tableCaption(label)}
      headers={[l.category, label]}
      rows={items.map((b) => [b.label, fmt(b.value, false)])}
      visible={showTable}
    />
  );
  return (
    <ChartFrame
      data-jk="bar-list"
      label={label}
      title={title}
      width={width}
      loading={loading}
      empty={!items.length}
      labels={labels}
      table={table}
      className={className}
      stateHeight={96}
    >
      {(W) => {
        const lw = Math.min(labelWidth, Math.max(56, W * 0.36));
        const vw = Math.min(valueWidth, Math.max(40, W * 0.22));
        const track = Math.max(8, W - lw - vw - GAP);
        return (
          <div className="jk-chart-plot">
            <div role="img" aria-label={summary}>
              <div role="list" className="flex flex-col gap-[6px]" onPointerLeave={() => setHover(null)}>
                {items.map((b, i) => (
                  <div
                    key={`${b.label}-${i}`}
                    role="listitem"
                    data-jk-part="row"
                    className="flex h-[22px] items-center gap-2 rounded-[6px]"
                    onPointerEnter={() => setHover(i)}
                    title={`${b.label}: ${fmt(b.value, false)}${b.rows !== undefined ? ` (${l.rowsCount(b.rows)})` : ''}`}
                    style={{ background: active === i ? 'var(--panel2)' : undefined }}
                  >
                    <span className="truncate text-right text-[12px] text-ink" style={{ width: lw }}>
                      {b.label}
                    </span>
                    <span className="relative h-[14px]" style={{ width: track }}>
                      <span
                        data-jk-part="bar"
                        className="absolute left-0 top-0 h-full"
                        style={{
                          width: `${Math.max(1.5, (Math.max(0, b.value) / max) * 100)}%`,
                          background: b.other ? 'var(--viz-muted)' : 'var(--viz-1)',
                          borderRadius: '0 4px 4px 0',
                        }}
                      />
                    </span>
                    <span className="text-[12px] tabular-nums text-[color:var(--mute)]" style={{ width: vw }}>
                      {fmt(b.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div
              {...nav.focusProps}
              role="group"
              aria-label={`${label}. ${l.navigate}`}
              className={cx('jk-chart-focus')}
            />
            <span className="sr-only" aria-live="polite" data-jk-part="live">
              {nav.byKeyboard && nav.active !== null && items[nav.active]
                ? `${items[nav.active]!.label}: ${fmt(items[nav.active]!.value, false)}`
                : ''}
            </span>
          </div>
        );
      }}
    </ChartFrame>
  );
}
