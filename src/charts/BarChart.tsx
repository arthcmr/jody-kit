import { useMemo } from 'react';
import { cx } from '../internal/cx';
import { useStableId } from '../internal/id';
import { formatValue } from './core/format';
import { barPath } from './core/paths';
import { bandScale, linearScale } from './core/scales';
import { stackExtent, stackSeries, type StackedPoint } from './core/stack';
import { estimateTextWidth, niceTicks, thinLabels } from './core/ticks';
import { ChartFrame } from './ChartFrame';
import { ChartTable } from './ChartTable';
import { ChartTooltip, type TooltipRow } from './ChartTooltip';
import { Legend } from './Legend';
import { resolveLabels } from './labels';
import { PatternDefs, seriesColor, seriesFill } from './palette';
import type { ChartBaseProps, ChartSeries, SeriesToggleProps } from './types';
import { useChartNav } from './useChartNav';
import { seriesId, useSeriesToggle } from './useSeriesToggle';

export interface BarChartProps extends ChartBaseProps, SeriesToggleProps {
  /** One or more series; `values[i]` belongs to `categories[i]`. */
  series: ChartSeries[];
  /** Category names, one per group of bars. */
  categories: readonly string[];
  /** `vertical` columns (default) or `horizontal` bars. */
  orientation?: 'vertical' | 'horizontal';
  /** Several series side by side (`grouped`, default) or on top of each other (`stacked`). */
  mode?: 'grouped' | 'stacked';
  /** Chart height in px. Default 168 vertical; horizontal grows with the number of categories. */
  height?: number;
  /** Write the value on each bar (on the total for stacked), so colour and height are not the only cue. */
  valueLabels?: boolean;
}

const L = 50;
const B = 22;
const TOP = 6;
const R = 8;
const RADIUS = 4;

const fit = (s: string, px: number): string => {
  const max = Math.max(2, Math.floor(px / (11 * 0.56)));
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

/**
 * Bar chart drawn as SVG with the same frame as `LineChart` (gutter 50, bottom 22, grid in `--viz-grid`, nice ticks). Vertical
 * or horizontal, grouped or stacked, one series or many. Bars round their outer end by 4px like the app's ranking bars.
 * Hover or focus a group for a tooltip; arrow keys move between groups.
 */
export function BarChart({
  series,
  categories,
  orientation = 'vertical',
  mode = 'grouped',
  height,
  valueLabels,
  legend = 'auto',
  hiddenSeries,
  defaultHiddenSeries,
  onHiddenSeriesChange,
  label,
  title,
  width,
  unit = 'count',
  currency,
  locale,
  loading,
  showTable,
  patterns,
  labels,
  className,
}: BarChartProps) {
  const l = resolveLabels(labels);
  const pid = useStableId(undefined, 'jk-bc');
  const n = categories.length;
  const horizontal = orientation === 'horizontal';
  const stacked = mode === 'stacked';
  const { toggle, isHidden, visible } = useSeriesToggle(series, {
    hiddenSeries,
    defaultHiddenSeries,
    onHiddenSeriesChange,
  });
  const nav = useChartNav(n);
  const fmtV = (v: number | null | undefined, compact: boolean | 'axis' = false) =>
    formatValue(v, unit, currency, { locale, compact });
  const colors = series.map((s, i) => seriesColor(i, s.color));
  const empty =
    n === 0 || series.length === 0 || series.every((s) => s.values.every((v) => v === null || v === undefined));
  const showLegend = legend === true || (legend === 'auto' && series.length > 1);
  const k = visible.length;
  const H = height ?? (horizontal ? TOP + B + Math.max(1, n) * (stacked || k <= 1 ? 28 : k * 14 + 12) : 168);
  const stack = useMemo(
    () => (stacked ? stackSeries(visible.map((i) => (series[i] as ChartSeries).values)) : null),
    [stacked, series, visible],
  );

  const val = (si: number, i: number): number | null => {
    const v = (series[si] as ChartSeries).values[i];
    return v === null || v === undefined ? null : v;
  };
  const rowsAt = (i: number): TooltipRow[] => {
    const rows: TooltipRow[] = visible
      .filter((si) => val(si, i) !== null)
      .map((si) => ({
        label: series.length > 1 ? (series[si] as ChartSeries).label : undefined,
        value: fmtV(val(si, i)),
        index: si,
        color: (series[si] as ChartSeries).color,
      }));
    if (stacked && rows.length > 1)
      rows.push({ label: l.total, value: fmtV(visible.reduce((a, si) => a + (val(si, i) ?? 0), 0)), strong: true });
    return rows;
  };

  const totals = categories.map((_, i) =>
    stacked
      ? visible.reduce((a, si) => a + (val(si, i) ?? 0), 0)
      : Math.max(...visible.map((si) => val(si, i) ?? -Infinity)),
  );
  const topI = totals.length ? totals.indexOf(Math.max(...totals)) : -1;
  const summary = l.summary(
    label,
    `${n} categories${series.length > 1 ? `, ${series.length} series` : ''}${topI >= 0 ? `, highest ${categories[topI]} ${fmtV(totals[topI])}` : ''}`,
  );
  const live = nav.active === null ? null : { heading: categories[nav.active] as string, rows: rowsAt(nav.active) };

  const table = (
    <ChartTable
      caption={l.tableCaption(label)}
      headers={[l.category, ...series.map((s) => s.label)]}
      rows={categories.map((c, i) => [c, ...series.map((s) => fmtV(s.values[i]))])}
      visible={showTable}
    />
  );

  return (
    <ChartFrame
      data-jk="bar-chart"
      label={label}
      title={title}
      width={width}
      loading={loading}
      empty={empty}
      labels={labels}
      stateHeight={H}
      className={className}
      table={table}
      legend={
        showLegend ? (
          <Legend
            patterns={patterns}
            labels={labels}
            onToggle={toggle}
            items={series.map((s, i) => ({
              id: seriesId(s, i),
              label: s.label,
              index: i,
              color: s.color,
              hidden: isHidden(s, i),
            }))}
          />
        ) : undefined
      }
    >
      {(W) => {
        const all = visible
          .flatMap((si) => (series[si] as ChartSeries).values)
          .filter((v): v is number => v !== null && v !== undefined);
        const [dmin, dmax] = stack ? stackExtent(stack) : [Math.min(0, ...all), Math.max(0, ...all)];
        const tk = niceTicks(dmin, dmax);
        const lo = tk[0] as number;
        const hi = (tk[tk.length - 1] as number) || 1;
        const catW = Math.max(0, ...categories.map((c) => estimateTextWidth(c)));
        const gutter = horizontal ? Math.round(Math.min(Math.max(56, catW + 14), W * 0.4)) : L;
        const rightPad = horizontal && valueLabels ? 52 : R;
        const vAxis = horizontal ? linearScale([lo, hi], [gutter, W - rightPad]) : linearScale([lo, hi], [H - B, TOP]);
        const cat = horizontal ? bandScale(n, [TOP, H - B], 0.3) : bandScale(n, [gutter, W - rightPad], 0.3);
        const zero = vAxis(0);
        const gap = 2;
        const inner = (i: number): { pos: number; size: number }[] => {
          const start = cat(i);
          if (stacked || k <= 1) return visible.map(() => ({ pos: start, size: cat.bandwidth }));
          const size = Math.max(1, (cat.bandwidth - gap * (k - 1)) / k);
          return visible.map((_, j) => ({ pos: start + j * (size + gap), size }));
        };
        const bar = (
          v: number,
          other: number,
          pos: number,
          size: number,
          round: boolean,
        ): { d: string; end: number } => {
          // `v` and `other` are the two ends of the bar on the value axis (data units)
          const a = vAxis(v);
          const b = vAxis(other);
          const from = Math.min(a, b);
          const len = Math.max(1, Math.abs(a - b));
          const positive = v >= other;
          if (horizontal)
            return {
              d: barPath(from, pos, len, size, RADIUS, round ? (positive ? 'right' : 'left') : 'none'),
              end: positive ? from + len : from,
            };
          return {
            d: barPath(pos, from, size, len, RADIUS, round ? (positive ? 'top' : 'bottom') : 'none'),
            end: positive ? from : from + len,
          };
        };
        const labelIdx = horizontal
          ? categories.map((_, i) => i)
          : thinLabels(n, cat.step, Math.min(catW, Math.max(24, cat.step * 2)));
        const hoverI = nav.active;
        const tipX =
          hoverI === null ? 0 : horizontal ? vAxis(Math.max(0, totals[hoverI] ?? 0)) : cat(hoverI) + cat.bandwidth / 2;
        const tipTop =
          hoverI === null || !horizontal
            ? undefined
            : Math.min(Math.max(0, cat(hoverI) + cat.bandwidth + 4), Math.max(0, H - 64));

        return (
          <div className="jk-chart-plot">
            <svg
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label={summary}
              className="block"
              onPointerLeave={() => nav.hover(null)}
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const p = horizontal
                  ? ((e.clientY - r.top) / (r.height || H)) * H
                  : ((e.clientX - r.left) / (r.width || W)) * W;
                nav.hover(n ? cat.indexAt(p) : null);
              }}
            >
              {patterns && <PatternDefs prefix={pid} colors={colors} />}
              {tk.map((v) =>
                horizontal ? (
                  <g key={v}>
                    <line x1={vAxis(v)} x2={vAxis(v)} y1={TOP} y2={H - B} stroke="var(--viz-grid)" strokeWidth="1" />
                    <text x={vAxis(v)} y={H - 4} textAnchor="middle" fontSize="11" fill="var(--mute)">
                      {fmtV(v, 'axis')}
                    </text>
                  </g>
                ) : (
                  <g key={v}>
                    <line x1={L} x2={W} y1={vAxis(v)} y2={vAxis(v)} stroke="var(--viz-grid)" strokeWidth="1" />
                    <text x={L - 8} y={vAxis(v) + 4} textAnchor="end" fontSize="11" fill="var(--mute)">
                      {fmtV(v, 'axis')}
                    </text>
                  </g>
                ),
              )}
              {hoverI !== null &&
                (horizontal ? (
                  <rect
                    data-jk-part="hover"
                    x={0}
                    width={W}
                    y={cat(hoverI) - (cat.step - cat.bandwidth) / 2}
                    height={cat.step}
                    rx="6"
                    fill="var(--panel2)"
                  />
                ) : (
                  <rect
                    data-jk-part="hover"
                    y={TOP}
                    height={H - B - TOP}
                    x={cat(hoverI) - (cat.step - cat.bandwidth) / 2}
                    width={cat.step}
                    rx="6"
                    fill="var(--panel2)"
                  />
                ))}
              {categories.map((c, i) =>
                horizontal ? (
                  <text
                    key={`l${i}`}
                    x={gutter - 8}
                    y={cat(i) + cat.bandwidth / 2 + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="rgb(var(--ink))"
                  >
                    {fit(c, gutter - 12)}
                    <title>{c}</title>
                  </text>
                ) : labelIdx.includes(i) ? (
                  <text
                    key={`l${i}`}
                    x={cat(i) + cat.bandwidth / 2}
                    y={H - 4}
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--mute)"
                  >
                    {fit(c, Math.max(24, cat.step * (labelIdx.length > 1 ? (labelIdx[1] as number) : n) - 6))}
                    <title>{c}</title>
                  </text>
                ) : null,
              )}
              {categories.map((_, i) => {
                const pos = inner(i);
                const segs = visible.map((si, j) => {
                  const v = val(si, i);
                  if (v === null) return null;
                  const fill = seriesFill(pid, si, colors[si] as string, !!patterns);
                  const p = pos[j] as { pos: number; size: number };
                  let d: string;
                  let end: number;
                  if (stack) {
                    const pt = (stack[j] as StackedPoint[])[i] as StackedPoint;
                    // the outermost segment on each side of zero gets the rounded end
                    const outer = visible.every(
                      (_o, jj) =>
                        jj <= j ||
                        (val(visible[jj] as number, i) ?? 0) >= 0 !== v >= 0 ||
                        (val(visible[jj] as number, i) ?? 0) === 0,
                    );
                    ({ d, end } = bar(pt.y1, pt.y0, p.pos, p.size, outer));
                  } else ({ d, end } = bar(v, 0, p.pos, p.size, true));
                  return { si, j, d, end, fill, v };
                });
                return (
                  <g
                    key={i}
                    data-jk-part="group"
                    className="jk-chart-bar"
                    opacity={hoverI !== null && hoverI !== i ? 0.55 : 1}
                  >
                    {segs.map((s) =>
                      s ? (
                        <path
                          key={s.si}
                          data-jk-part="bar"
                          data-series={seriesId(series[s.si] as ChartSeries, s.si)}
                          d={s.d}
                          fill={s.fill}
                          stroke={stacked ? 'var(--panel)' : undefined}
                          strokeWidth={stacked ? 1 : undefined}
                        />
                      ) : null,
                    )}
                    {valueLabels &&
                      (stacked
                        ? (() => {
                            const total = visible.reduce((a, si) => a + (val(si, i) ?? 0), 0);
                            const t = vAxis(Math.max(0, total));
                            return horizontal ? (
                              <text x={t + 6} y={cat(i) + cat.bandwidth / 2 + 4} fontSize="11" fill="rgb(var(--ink))">
                                {fmtV(total, true)}
                              </text>
                            ) : (
                              <text
                                x={cat(i) + cat.bandwidth / 2}
                                y={t - 4}
                                textAnchor="middle"
                                fontSize="11"
                                fill="rgb(var(--ink))"
                              >
                                {fmtV(total, true)}
                              </text>
                            );
                          })()
                        : segs.map((s) => {
                            if (!s) return null;
                            const p = pos[s.j] as { pos: number; size: number };
                            if (horizontal) {
                              return (
                                <text
                                  key={s.si}
                                  x={s.v >= 0 ? s.end + 6 : s.end - 6}
                                  y={p.pos + p.size / 2 + 4}
                                  textAnchor={s.v >= 0 ? 'start' : 'end'}
                                  fontSize="11"
                                  fill="rgb(var(--ink))"
                                >
                                  {fmtV(s.v, true)}
                                </text>
                              );
                            }
                            if (p.size < 20 && k > 1) return null;
                            return (
                              <text
                                key={s.si}
                                x={p.pos + p.size / 2}
                                y={s.v >= 0 ? s.end - 4 : s.end + 12}
                                textAnchor="middle"
                                fontSize="11"
                                fill="rgb(var(--ink))"
                              >
                                {fmtV(s.v, true)}
                              </text>
                            );
                          }))}
                  </g>
                );
              })}
              <line
                x1={horizontal ? zero : L}
                x2={horizontal ? zero : W}
                y1={horizontal ? TOP : zero}
                y2={horizontal ? H - B : zero}
                stroke="var(--mute)"
                strokeWidth="1"
                opacity="0.45"
              />
            </svg>
            {hoverI !== null && live && (
              <ChartTooltip
                x={tipX}
                containerWidth={W}
                heading={live.heading}
                rows={live.rows}
                patterns={patterns}
                top={tipTop}
              />
            )}
            <div
              {...nav.focusProps}
              role="group"
              aria-label={`${label}. ${l.navigate}`}
              className={cx('jk-chart-focus')}
            />
            <span className="sr-only" aria-live="polite" data-jk-part="live">
              {nav.byKeyboard && live
                ? `${live.heading}: ${live.rows.map((r) => (r.label ? `${r.label as string} ${r.value as string}` : (r.value as string))).join(', ')}`
                : ''}
            </span>
          </div>
        );
      }}
    </ChartFrame>
  );
}
