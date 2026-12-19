import { useEffect, useMemo } from 'react';
import { cx } from '../internal/cx';
import { formatPeriod, type ValueUnit } from './core/format';
import {
  byCategory,
  candidates as makeCandidates,
  kpiValue,
  overTime,
  profileColumns,
  type ProfileOptions,
} from './core/profile';
import { resolveChoice } from './core/pick';
import type { ChartCandidate, ChartDataTable, ChartSpec, KpiCandidate, TableProfile } from './core/types';
import { BarList } from './BarList';
import { KpiTile } from './KpiTile';
import { LineChart } from './LineChart';
import { resolveLabels, type ChartLabels } from './labels';

export interface AutoChartProps {
  /** The table to chart: `{ title?, columns: [{ id, name }], rows: [{ cells: { [columnId]: value } }] }`. */
  table: ChartDataTable;
  /** A choice of key numbers and charts by candidate id (for example from a model). Without it, or when none of its ids exist, simple rules choose. */
  spec?: ChartSpec | null;
  /** Width of the charts in px. Without it they fill the container. */
  width?: number;
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  /** Show the data tables on screen. */
  showTable?: boolean;
  /** Fill and mark series with patterns in addition to colour. */
  patterns?: boolean;
  /** Show the loading state. */
  loading?: boolean;
  /** Reads formula cells differently (see `profileColumns`). */
  profileOptions?: ProfileOptions;
  /** Called with what was chosen, for example to show "Picked by simple rules". */
  onResolve?: (choice: { spec: ChartSpec; kpis: KpiCandidate[]; charts: ChartCandidate[] }) => void;
  labels?: Partial<ChartLabels>;
  className?: string;
}

const unitOf = (p: TableProfile, c: ChartCandidate): { unit: ValueUnit; currency: string | null } => {
  const col = c.y ? p.columns.find((x) => x.id === c.y) : undefined;
  return { unit: col?.unit ?? 'count', currency: col?.currency ?? null };
};

/**
 * Charts a table by itself: profiles the columns, then draws the key numbers and charts the rules pick (or the ones named in
 * `spec`). A line over time becomes `LineChart`, ranked categories become `BarList`, key numbers become `KpiTile`s. This is the
 * layout of the app's visual card without its chrome (header, footer, model call).
 */
export function AutoChart({
  table,
  spec,
  width,
  locale,
  showTable,
  patterns,
  loading,
  profileOptions,
  onResolve,
  labels,
  className,
}: AutoChartProps) {
  const l = resolveLabels(labels);
  const profile = useMemo(() => profileColumns(table, profileOptions), [table, profileOptions]);
  const cands = useMemo(() => makeCandidates(profile), [profile]);
  const choice = useMemo(() => resolveChoice(profile, spec, cands), [profile, spec, cands]);
  const key = choice.spec;
  useEffect(() => onResolve?.(choice), [choice, onResolve]);
  if (loading || profile.rows === 0 || (!choice.kpis.length && !choice.charts.length)) {
    return (
      <BarList
        data-jk="auto-chart"
        label={table.title ?? 'Chart'}
        items={[]}
        loading={loading}
        width={width}
        labels={labels}
        className={className}
      />
    );
  }
  return (
    <div data-jk="auto-chart" data-picked-by={key.by} className={cx('jk-chart flex flex-col gap-5', className)}>
      {choice.kpis.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {choice.kpis.map((k) => {
            const v = kpiValue(profile, k);
            const note =
              v.of ??
              (k.kind === 'latest' && v.at !== undefined && v.period
                ? v.period === 'week'
                  ? l.weekOf(formatPeriod(v.at, v.period, locale))
                  : formatPeriod(v.at, v.period, locale)
                : undefined);
            return (
              <KpiTile
                key={k.id}
                className="min-w-[140px]"
                label={k.label}
                value={v.value}
                unit={k.unit}
                currency={k.currency}
                previous={v.prev}
                period={v.period}
                spark={v.spark}
                note={note}
                locale={locale}
                labels={labels}
              />
            );
          })}
        </div>
      )}
      {choice.charts.map((c) => {
        const u = unitOf(profile, c);
        if (c.type === 'line') {
          const s = overTime(profile, c.x, c.y);
          const last = s.points[s.points.length - 1];
          return (
            <LineChart
              key={c.id}
              title={c.label}
              label={c.label}
              x={s.points.map((p) => p.t)}
              grain={s.grain}
              series={[{ label: c.label, values: s.points.map((p) => p.v), partial: !!last?.partial }]}
              width={width}
              locale={locale}
              showTable={showTable}
              patterns={patterns}
              labels={labels}
              {...u}
            />
          );
        }
        const s = byCategory(profile, c.x, c.y, 6);
        return (
          <BarList
            key={c.id}
            title={c.label}
            label={c.label}
            items={s.bars.map((b) => ({
              label: b.label,
              value: b.v,
              rows: s.agg !== 'count' ? b.n : undefined,
              other: b.other,
            }))}
            width={width}
            locale={locale}
            showTable={showTable}
            labels={labels}
            {...u}
          />
        );
      })}
    </div>
  );
}
