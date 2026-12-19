import { useMemo, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { useStableId } from '../internal/id';
import { formatShare, formatValue } from './core/format';
import { arcPath, layoutArcs } from './core/arc';
import { estimateTextWidth } from './core/ticks';
import { ChartFrame } from './ChartFrame';
import { ChartTable } from './ChartTable';
import { Legend } from './Legend';
import { resolveLabels } from './labels';
import { PatternDefs, seriesColor, seriesFill } from './palette';
import type { ChartBaseProps, SeriesToggleProps } from './types';
import { useChartNav } from './useChartNav';
import { useControllable } from '../internal/controllable';

export interface DonutSlice {
  /** Stable id; defaults to the index. */
  id?: string;
  label: string;
  /** Size of the slice. Zero, negative and missing values draw nothing. */
  value: number;
  /** Colour override. Defaults to the palette. */
  color?: string;
}

export interface DonutProps extends ChartBaseProps, Omit<SeriesToggleProps, 'legend'> {
  /** The slices. */
  data: DonutSlice[];
  /** Diameter in px. Shrinks to fit a narrow container. Default 160. */
  size?: number;
  /** Ring thickness in px. Default 22. */
  thickness?: number;
  /** Large text in the middle. Default: the total (or the hovered slice). */
  centerValue?: ReactNode;
  /** Small text under it. Default: "Total" (or the hovered slice name). */
  centerLabel?: ReactNode;
  /** Show the legend with each slice's value and share. Default true. */
  legend?: boolean;
}

const GAP = 0.025;

/**
 * Donut chart drawn as SVG arcs from the `--viz-*` palette. The legend doubles as direct labels: every slice is named with
 * its value and share, so colour is never the only cue. Hover or arrow to a slice and the centre shows it. Click a legend entry
 * to hide a slice. Slices are named in the data table.
 */
export function Donut({
  data,
  size = 160,
  thickness = 22,
  centerValue,
  centerLabel,
  legend = true,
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
}: DonutProps) {
  const l = resolveLabels(labels);
  const pid = useStableId(undefined, 'jk-dn');
  const [hidden, setHidden] = useControllable<string[]>({
    value: hiddenSeries,
    defaultValue: defaultHiddenSeries ?? [],
    onChange: onHiddenSeriesChange,
  });
  const idOf = (s: DonutSlice, i: number): string => s.id ?? String(i);
  const toggle = (id: string) => setHidden(hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id]);
  const shown = useMemo(
    () =>
      data
        .map((s, i) => ({ s, i }))
        .filter(({ s, i }) => !hidden.includes(idOf(s, i)) && Number.isFinite(s.value) && s.value > 0),
    [data, hidden],
  );
  const nav = useChartNav(shown.length);
  const fmtV = (v: number, compact: boolean | 'axis' = true) => formatValue(v, unit, currency, { locale, compact });
  const total = shown.reduce((a, { s }) => a + s.value, 0);
  const colors = data.map((s, i) => seriesColor(i, s.color));
  const empty = !data.length || !data.some((s) => s.value > 0);
  const arcs = useMemo(
    () =>
      layoutArcs(
        shown.map(({ s }) => s.value),
        GAP,
      ),
    [shown],
  );
  const top = shown.reduce<{ s: DonutSlice; i: number } | null>((a, c) => (!a || c.s.value > a.s.value ? c : a), null);
  const summary = l.summary(
    label,
    top
      ? `${data.length} slices, total ${fmtV(total, false)}, largest ${top.s.label} ${formatShare(top.s.value, total, locale)}`
      : l.empty,
  );
  const active = nav.active === null ? null : (shown[nav.active] ?? null);

  const table = (
    <ChartTable
      caption={l.tableCaption(label)}
      headers={[l.category, label, l.share]}
      rows={data.map((s) => [
        s.label,
        fmtV(s.value, false),
        formatShare(
          s.value,
          data.reduce((a, d) => a + (d.value > 0 ? d.value : 0), 0),
          locale,
        ),
      ])}
      visible={showTable}
    />
  );

  return (
    <ChartFrame
      data-jk="donut"
      label={label}
      title={title}
      width={width}
      loading={loading}
      empty={empty}
      labels={labels}
      stateHeight={size}
      className={className}
      table={table}
    >
      {(W) => {
        const d = Math.max(96, Math.min(size, W));
        const cx0 = d / 2;
        const r1 = d / 2 - 4;
        const t = Math.min(thickness, r1 - 12);
        const r0 = r1 - t;
        const inner = r0 * 2 - 10;
        const valueText = active ? fmtV(active.s.value) : centerValue;
        const caption = active ? active.s.label : centerLabel;
        const vSize = 22;
        const valueStr = typeof valueText === 'string' || typeof valueText === 'number' ? String(valueText) : null;
        const fitSize = valueStr ? Math.max(11, Math.min(vSize, Math.floor(inner / (valueStr.length * 0.6)))) : vSize;
        const captionStr = typeof caption === 'string' ? caption : null;
        const cap = captionStr
          ? estimateTextWidth(captionStr) > inner
            ? `${captionStr.slice(0, Math.max(2, Math.floor(inner / (11 * 0.56)) - 1))}…`
            : captionStr
          : null;
        const wide = W >= d + 150;
        const liveText =
          nav.byKeyboard && active
            ? `${active.s.label}: ${fmtV(active.s.value, false)}, ${formatShare(active.s.value, total, locale)}`
            : '';
        return (
          <div className={cx('flex gap-x-6 gap-y-3', wide ? 'flex-row items-center' : 'flex-col items-start')}>
            <div className="jk-chart-plot flex-none" style={{ width: d, height: d }}>
              <svg
                width={d}
                height={d}
                viewBox={`0 0 ${d} ${d}`}
                role="img"
                aria-label={summary}
                className="block"
                onPointerLeave={() => nav.hover(null)}
              >
                {patterns && <PatternDefs prefix={pid} colors={colors} />}
                {shown.map(({ s, i }, k) => {
                  const a = arcs[k]!;
                  const on = nav.active === k;
                  return (
                    <path
                      key={idOf(s, i)}
                      data-jk-part="slice"
                      className="jk-chart-bar"
                      d={arcPath(cx0, cx0, r0, on ? r1 + 3 : r1, a.a0, a.a1)}
                      fill={seriesFill(pid, i, colors[i] as string, !!patterns)}
                      opacity={nav.active !== null && !on ? 0.6 : 1}
                      stroke={patterns ? 'var(--panel)' : undefined}
                      strokeWidth={patterns ? 1 : undefined}
                      fillRule="evenodd"
                      onPointerEnter={() => nav.hover(k)}
                    />
                  );
                })}
                {(valueText !== undefined || !active) && (
                  <text
                    x={cx0}
                    y={cx0 + (cap || captionStr || centerLabel === undefined ? -2 : 8)}
                    textAnchor="middle"
                    fontSize={fitSize}
                    fontWeight="600"
                    fill="rgb(var(--ink))"
                    data-jk-part="center-value"
                  >
                    {valueText ?? fmtV(total)}
                  </text>
                )}
                {(cap || (!active && centerLabel === undefined)) && (
                  <text
                    x={cx0}
                    y={cx0 + 16}
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--mute)"
                    data-jk-part="center-label"
                  >
                    {cap ?? l.total}
                  </text>
                )}
              </svg>
              <div
                {...nav.focusProps}
                role="group"
                aria-label={`${label}. ${l.navigate}`}
                className="jk-chart-focus"
                style={{ borderRadius: '50%' }}
              />
              <span className="sr-only" aria-live="polite" data-jk-part="live">
                {liveText}
              </span>
            </div>
            {legend && (
              <Legend
                className="min-w-0 flex-1 !flex-col !gap-0.5"
                patterns={patterns}
                labels={labels}
                onToggle={toggle}
                items={data.map((s, i) => ({
                  id: idOf(s, i),
                  label: s.label,
                  index: i,
                  color: s.color,
                  hidden: hidden.includes(idOf(s, i)),
                  detail: hidden.includes(idOf(s, i))
                    ? undefined
                    : `${fmtV(s.value)} (${formatShare(s.value, total, locale)})`,
                }))}
              />
            )}
          </div>
        );
      }}
    </ChartFrame>
  );
}
