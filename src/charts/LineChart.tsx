import { useMemo } from 'react';
import { cx } from '../internal/cx';
import { useStableId } from '../internal/id';
import { formatPeriod, formatValue, grainFromStep, type Grain } from './core/format';
import { areaPath, bandPath, linePath, type Pt } from './core/paths';
import { linearScale, pointScale, timeScale } from './core/scales';
import { stackExtent, stackSeries } from './core/stack';
import { estimateTextWidth, fitLabelIndices, fitTicks, niceTicks } from './core/ticks';
import { ChartFrame } from './ChartFrame';
import { ChartTable } from './ChartTable';
import { ChartTooltip, type TooltipRow } from './ChartTooltip';
import { Legend } from './Legend';
import { resolveLabels } from './labels';
import {
  DASHES,
  markerPath,
  markerShape,
  patternIndex,
  PatternDefs,
  seriesColor,
  seriesFill,
  strokeOnly,
} from './palette';
import type { ChartBaseProps, ChartSeries, SeriesToggleProps } from './types';
import { useChartNav } from './useChartNav';
import { seriesId, useSeriesToggle } from './useSeriesToggle';

export interface LineChartProps extends ChartBaseProps, SeriesToggleProps {
  /** One or more series. Each has one value per x position. */
  series: ChartSeries[];
  /** X positions: epoch ms in UTC (drawn as dates with `grain`), or plain labels. */
  x: readonly (number | string)[];
  /** Period of date x values: picks the label format ("Jan 5", "Jan 26", "Q1 2026", "2026"). Default: from the spacing. */
  grain?: Grain;
  /** `point` spaces positions evenly (the app). `time` spaces dates by real time. Default `point`. */
  xScale?: 'point' | 'time';
  /** Chart height in px. Default 168. */
  height?: number;
  /**
   * Fill under the line. `true` is the app's faint 0.08 fill; a number sets the opacity. Default: the faint fill for a single
   * series, none for several.
   */
  area?: boolean | number;
  /** Stack the series on top of each other (areas stack, lines follow the stack top). */
  stacked?: boolean;
  /** Write each series name at the end of its line, so colour is not the only cue. Reserves room on the right. */
  directLabels?: boolean;
  /** Draw a marker at every point. Always on with `patterns`. */
  markers?: boolean;
  /**
   * Where the value axis starts. `zero` (default): nice ticks from zero, as the app draws them, for amounts and counts.
   * `fit`: nice ticks around the data, for rates and usage where zero would flatten the line (not with `stacked`).
   */
  yDomain?: 'zero' | 'fit';
  /** @internal Which component this is, for `data-jk`. */
  variant?: 'line' | 'area';
}

const L = 50;
const B = 22;
const TOP = 6;
const R = 8;
const LABEL_MAX = 84;

const truncate = (s: string, px: number): string => {
  const max = Math.max(3, Math.floor(px / (11 * 0.56)));
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

/**
 * Line chart, one or many series. With one series and default props it is VizCard `LineChart`: height 168, left gutter 50,
 * bottom 22, top 6, right 8, nice ticks from zero, grid lines in `--viz-grid`, 2px line with a faint area, a dashed final
 * segment for an unfinished period, a ringed end dot, a dashed crosshair and tooltip on hover.
 *
 * Extras: several series (palette `--viz-1` to `--viz-6`), legend with toggles, `directLabels`, `patterns` (dashes and marker
 * shapes), `stacked`, keyboard (focus the chart, then arrow keys), locale, and a data table for assistive tech.
 */
export function LineChart({
  series,
  x,
  grain,
  xScale = 'point',
  height: H = 168,
  area,
  stacked,
  directLabels,
  markers,
  yDomain = 'zero',
  variant = 'line',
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
}: LineChartProps) {
  const l = resolveLabels(labels);
  const pid = useStableId(undefined, 'jk-lc');
  const n = x.length;
  const { toggle, isHidden, visible } = useSeriesToggle(series, {
    hiddenSeries,
    defaultHiddenSeries,
    onHiddenSeriesChange,
  });
  const nav = useChartNav(n);
  const numericX = n > 0 && x.every((v) => typeof v === 'number');
  const times = numericX ? (x as number[]) : null;
  const g: Grain =
    grain ?? (times && n > 1 ? grainFromStep(((times[n - 1] as number) - (times[0] as number)) / (n - 1)) : 'day');
  const fmtV = (v: number | null | undefined, compact: boolean | 'axis' = false) =>
    formatValue(v, unit, currency, { locale, compact });
  const xText = (i: number): string => (times ? formatPeriod(times[i] as number, g, locale) : String(x[i]));

  const empty =
    n === 0 || series.length === 0 || series.every((s) => s.values.every((v) => v === null || v === undefined));
  const colors = series.map((s, i) => seriesColor(i, s.color));
  const fillOpacity =
    area === undefined
      ? series.length === 1 && !stacked
        ? 0.08
        : stacked
          ? 0.18
          : 0
      : area === true
        ? 0.08
        : area === false
          ? 0
          : area;
  const showLegend = legend === true || (legend === 'auto' && series.length > 1);

  const stack = useMemo(
    () => (stacked ? stackSeries(visible.map((i) => (series[i] as ChartSeries).values)) : null),
    [stacked, series, visible],
  );
  const live = (() => {
    if (nav.active === null) return null;
    const i = nav.active;
    const last = i === n - 1;
    const heading = `${g === 'week' && times ? l.weekOf(xText(i)) : xText(i)}${series.some((s) => s.partial) && last ? `, ${l.soFar}` : ''}`;
    const rows: TooltipRow[] = visible
      .filter(
        (si) => (series[si] as ChartSeries).values[i] !== null && (series[si] as ChartSeries).values[i] !== undefined,
      )
      .map((si) => ({
        label: series.length > 1 ? (series[si] as ChartSeries).label : undefined,
        value: fmtV((series[si] as ChartSeries).values[i]),
        index: si,
        color: (series[si] as ChartSeries).color,
      }));
    if (stacked && rows.length > 1)
      rows.push({
        label: l.total,
        value: fmtV(visible.reduce((a, si) => a + ((series[si] as ChartSeries).values[i] ?? 0), 0)),
        strong: true,
      });
    return { heading, rows };
  })();

  const first = series[0]?.values.find((v) => v !== null && v !== undefined) ?? null;
  const lastVal = [...(series[0]?.values ?? [])].reverse().find((v) => v !== null && v !== undefined) ?? null;
  const summary =
    series.length === 1
      ? l.summary(label, `from ${fmtV(first)} to ${fmtV(lastVal)}`)
      : l.summary(
          label,
          `${series.length} series, ${n} points from ${n ? xText(0) : ''} to ${n ? xText(n - 1) : ''}. ` +
            series
              .map((s) => {
                const vs = s.values.filter((v): v is number => v !== null && v !== undefined);
                return `${s.label} from ${fmtV(vs[0])} to ${fmtV(vs[vs.length - 1])}`;
              })
              .join('; '),
        );

  const table = (
    <ChartTable
      caption={l.tableCaption(label)}
      headers={[times ? l.period : l.category, ...series.map((s) => s.label)]}
      rows={Array.from({ length: n }, (_, i) => [xText(i), ...series.map((s) => fmtV(s.values[i]))])}
      visible={showTable}
    />
  );

  return (
    <ChartFrame
      data-jk={variant === 'area' ? 'area-chart' : 'line-chart'}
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
            label={l.series}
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
        // plot geometry
        const dl = directLabels
          ? Math.min(LABEL_MAX, Math.max(...series.map((s) => estimateTextWidth(s.label)), 0) + 16) + 6
          : 0;
        const right = R + dl;
        const vals = visible
          .flatMap((i) => (series[i] as ChartSeries).values)
          .filter((v): v is number => v !== null && v !== undefined);
        const [dmin, dmax] = stack ? stackExtent(stack) : [Math.min(0, ...vals), Math.max(0, ...vals)];
        const tk =
          yDomain === 'fit' && !stack && vals.length
            ? fitTicks(Math.min(...vals), Math.max(...vals))
            : niceTicks(dmin, dmax);
        const lo = tk[0] as number;
        const top = (tk[tk.length - 1] as number) || 1;
        const Y = linearScale([lo, top], [H - B, TOP]);
        const px = pointScale(n, [L, W - right]);
        const tScale = times && xScale === 'time' ? timeScale(times, [L, W - right]) : null;
        const X = (i: number): number => (n < 2 ? L + (W - L - dl) / 2 : tScale ? tScale(times![i] as number) : px(i));
        const nearest = (xp: number): number => (tScale ? tScale.nearest(xp) : px.nearest(xp));
        const xLabels = fitLabelIndices(n, { at: X, width: (i) => estimateTextWidth(xText(i)) });
        const base = Y(Math.max(lo, Math.min(0, top)));
        const showMarkers = !!patterns || !!markers;
        const hoverI = nav.active;

        const pointsOf = (si: number): (Pt | null)[] => {
          const s = series[si] as ChartSeries;
          if (stack) {
            const k = visible.indexOf(si);
            return Array.from({ length: n }, (_, i) =>
              s.values[i] === null || s.values[i] === undefined
                ? null
                : ([X(i), Y((stack[k] as { y1: number }[])[i]!.y1)] as Pt),
            );
          }
          return Array.from({ length: n }, (_, i) =>
            s.values[i] === null || s.values[i] === undefined ? null : ([X(i), Y(s.values[i] as number)] as Pt),
          );
        };

        // direct labels at the end of each line, nudged apart
        const ends = directLabels
          ? (() => {
              const e = visible
                .map((si) => {
                  const pts = pointsOf(si);
                  const lastI = pts
                    .map((p, i) => (p ? i : -1))
                    .filter((i) => i >= 0)
                    .pop();
                  return lastI === undefined ? null : { si, x: (pts[lastI] as Pt)[0], y: (pts[lastI] as Pt)[1] };
                })
                .filter((v): v is { si: number; x: number; y: number } => !!v)
                .sort((a, b) => a.y - b.y);
              let prev = -Infinity;
              return e.map((p) => {
                const y = Math.max(p.y, prev + 12);
                prev = y;
                return { ...p, ty: y };
              });
            })()
          : [];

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
                const xp = ((e.clientX - r.left) / (r.width || W)) * W;
                nav.hover(n ? nearest(xp) : null);
              }}
            >
              {patterns && stacked && <PatternDefs prefix={pid} colors={colors} />}
              {tk.map((v) => (
                <g key={v}>
                  <line x1={L} x2={W} y1={Y(v)} y2={Y(v)} stroke="var(--viz-grid)" strokeWidth="1" />
                  <text x={L - 8} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="var(--mute)">
                    {fmtV(v, 'axis')}
                  </text>
                </g>
              ))}
              {xLabels.map((i) => (
                <text
                  key={i}
                  x={X(i)}
                  y={H - 4}
                  textAnchor={i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}
                  fontSize="11"
                  fill="var(--mute)"
                >
                  {xText(i)}
                </text>
              ))}
              {/* areas */}
              {fillOpacity > 0 &&
                visible.map((si, k) => {
                  const s = series[si] as ChartSeries;
                  const cut = s.partial && n > 1 ? n - 1 : n;
                  const fill = seriesFill(pid, si, colors[si] as string, !!patterns && !!stacked);
                  if (stack) {
                    const lay = stack[k] as { y0: number; y1: number }[];
                    const top = Array.from({ length: cut }, (_, i) => [X(i), Y(lay[i]!.y1)] as Pt);
                    const bot = Array.from({ length: cut }, (_, i) => [X(i), Y(lay[i]!.y0)] as Pt);
                    return (
                      <path
                        key={si}
                        data-jk-part="area"
                        d={bandPath(top, bot)}
                        fill={fill}
                        opacity={patterns ? 0.85 : fillOpacity * 3.2}
                      />
                    );
                  }
                  return (
                    <path
                      key={si}
                      data-jk-part="area"
                      d={areaPath(pointsOf(si).slice(0, cut), base)}
                      fill={fill}
                      opacity={fillOpacity}
                    />
                  );
                })}
              {/* lines */}
              {visible.map((si) => {
                const s = series[si] as ChartSeries;
                const pts = pointsOf(si);
                const cut = s.partial && n > 1 ? n - 1 : n;
                const dash = patterns ? DASHES[patternIndex(si)] : undefined;
                const a = pts[cut - 1];
                const b = pts[cut];
                return (
                  <g key={si} data-jk-part="series" data-series={seriesId(s, si)}>
                    <path
                      d={linePath(pts.slice(0, cut))}
                      fill="none"
                      stroke={colors[si]}
                      strokeWidth="2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      strokeDasharray={dash}
                    />
                    {cut < n && a && b && (
                      <path
                        d={`M${a[0]},${a[1]} L${b[0]},${b[1]}`}
                        fill="none"
                        stroke={colors[si]}
                        strokeWidth="2"
                        strokeDasharray="4 4"
                        strokeLinecap="round"
                      />
                    )}
                    {showMarkers &&
                      pts.map((p, i) => {
                        if (!p) return null;
                        const sh = markerShape(si);
                        return strokeOnly(sh) ? (
                          <path
                            key={i}
                            d={markerPath(sh, p[0], p[1], 3)}
                            fill="none"
                            stroke={colors[si]}
                            strokeWidth="1.8"
                          />
                        ) : (
                          <path
                            key={i}
                            d={markerPath(sh, p[0], p[1], 3)}
                            fill={colors[si]}
                            stroke="var(--panel)"
                            strokeWidth="1"
                          />
                        );
                      })}
                  </g>
                );
              })}
              {/* end dots */}
              {hoverI === null &&
                visible.map((si) => {
                  const s = series[si] as ChartSeries;
                  const pts = pointsOf(si);
                  const lastI = pts
                    .map((p, i) => (p ? i : -1))
                    .filter((i) => i >= 0)
                    .pop();
                  if (lastI === undefined || showMarkers) return null;
                  const p = pts[lastI] as Pt;
                  const partial = !!s.partial && lastI === n - 1;
                  return (
                    <circle
                      key={si}
                      data-jk-part="end"
                      cx={p[0]}
                      cy={p[1]}
                      r="4"
                      fill={partial ? 'var(--panel)' : colors[si]}
                      stroke={partial ? colors[si] : 'var(--panel)'}
                      strokeWidth="2"
                    />
                  );
                })}
              {/* direct labels */}
              {ends.map((e) => (
                <g key={e.si} data-jk-part="direct-label">
                  <line
                    x1={e.x + 6}
                    x2={e.x + 14}
                    y1={e.ty}
                    y2={e.ty}
                    stroke={colors[e.si]}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={patterns ? DASHES[patternIndex(e.si)] : undefined}
                  />
                  <text x={e.x + 18} y={e.ty + 4} fontSize="11" fill="rgb(var(--ink))">
                    {truncate((series[e.si] as ChartSeries).label, LABEL_MAX)}
                  </text>
                </g>
              ))}
              {hoverI !== null && n > 0 && (
                <g data-jk-part="crosshair">
                  <line
                    x1={X(hoverI)}
                    x2={X(hoverI)}
                    y1={TOP}
                    y2={H - B}
                    stroke="var(--mute)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  {visible.map((si) => {
                    const p = pointsOf(si)[hoverI];
                    return p ? (
                      <circle
                        key={si}
                        cx={p[0]}
                        cy={p[1]}
                        r="4.5"
                        fill={colors[si]}
                        stroke="var(--panel)"
                        strokeWidth="2"
                      />
                    ) : null;
                  })}
                </g>
              )}
            </svg>
            {hoverI !== null && live && n > 0 && (
              <ChartTooltip
                x={X(hoverI)}
                containerWidth={W}
                heading={live.heading}
                rows={live.rows}
                patterns={patterns}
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

export interface AreaChartProps extends LineChartProps {}

/** `LineChart` with a visible area under each line (opacity 0.18 unless `area` says otherwise). Pass `stacked` to stack. */
export function AreaChart({ area, ...rest }: AreaChartProps) {
  return <LineChart area={area ?? 0.18} variant="area" {...rest} />;
}
