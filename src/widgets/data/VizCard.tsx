// The board's visual card (jody-app tables/VizCard.jsx): the title, Jody's one-line read, key numbers and charts from
// a table (the charts module's AutoChart), and a footer naming the table they come from. The kit adds a chart type
// switch (Auto, Line, Bars). The data is the card's own table or a linked table item's; the host passes it in.
import { forwardRef, useMemo, useState, type HTMLAttributes, type ReactNode } from 'react';
import { ChartColumn, RotateCw, Table2 } from 'lucide-react';
import { cx } from '../../internal/cx';
import { Segmented } from '../../primitives/Segmented';
import { AutoChart, candidates, dataKey, pickChart, profileColumns } from '../../charts';
import type { ChartCandidate, ChartDataTable, ChartLabels, ChartSpec } from '../../charts';
import type { TableData } from '../../table';

/** What the card charts: `auto` follows the spec (or the rules), `line` and `bar` force one chart of that type. */
export type VizChartType = 'auto' | 'line' | 'bar';

/** Every visible string of the visual card. */
export interface VizCardLabels {
  /** Title when nothing names it. Default "Visual". */
  visual: string;
  /** Name of the chart type switch. Default "Chart type". */
  chartType: string;
  auto: string;
  line: string;
  bar: string;
  /** Header note while the model picks. Default "Jody is looking…". */
  picking: string;
  /** Marks a sentence written before the table changed. */
  stale: string;
  /** Source button, "From Orders · 6 rows". */
  from: (table: string, rows: number) => string;
  /** Tooltip of the source button. */
  selectSource: string;
  pickedByJody: string;
  pickedByRules: string;
  /** The user chose the chart type. */
  pickedByYou: string;
  /** Ask button. */
  ask: string;
  /** Ask button once the table changed after the pick. */
  update: string;
  askHint: string;
  /** Empty state: no table linked and no data. */
  noSource: string;
  noSourceHint: string;
  /** Empty state: the linked table is gone. */
  orphan: string;
  /** Empty state: the table has no rows. */
  noRows: string;
  /** Fallback table name in the source button. */
  table: string;
}

/** English copy. */
export const VIZ_CARD_LABELS: VizCardLabels = {
  visual: 'Visual',
  chartType: 'Chart type',
  auto: 'Auto',
  line: 'Line',
  bar: 'Bars',
  picking: 'Jody is looking…',
  stale: '(written before the table changed)',
  from: (t, n) => `From ${t} · ${n} row${n === 1 ? '' : 's'}`,
  selectSource: 'Select the table these come from',
  pickedByJody: 'Picked by Jody',
  pickedByRules: 'Picked by simple rules',
  pickedByYou: 'Chosen by you',
  ask: 'Ask Jody again',
  update: 'Update',
  askHint: 'Jody looks at the table again',
  noSource: 'No data to chart yet.',
  noSourceHint: 'Link a table to this card to see key numbers and charts.',
  orphan: 'The table this came from was deleted.',
  noRows: 'The table has no rows yet.',
  table: 'Table',
};

/** A kit table as the chart module reads it (the legacy `check` kind marks checkbox columns). */
export const chartTableOf = (t: TableData): ChartDataTable => ({
  title: t.title,
  columns: t.cols.map((c) => ({ id: c.id, name: c.name, kind: c.kind === 'checkbox' ? 'check' : c.kind })),
  rows: t.rows.map((r) => ({ id: r.id, cells: r.cells })),
});

export interface VizCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** The table to chart. `null` when a linked table is gone, `undefined` when nothing is linked. */
  table?: TableData | null;
  /** Card title. Default: the spec's title, then the table's. */
  title?: string;
  /** A choice of key numbers and charts by candidate id (for example from a model). Rules choose without it. */
  spec?: ChartSpec | null;
  /** The chart type. Default `auto`. */
  chart?: VizChartType;
  /** Called when the user switches the chart type. Without it there is no switch. */
  onChartChange?: (chart: VizChartType) => void;
  /** Data key of the table when the spec was written (`dataKey`); when it differs the sentence is marked stale. */
  dataKey?: string;
  /** A model is picking now. */
  picking?: boolean;
  /** Show only the header. */
  folded?: boolean;
  /** Select the source table. Without it the source line is plain text. */
  onSelectSource?: () => void;
  /** Ask the model to pick again. Without it the button is not shown. */
  onAskAgain?: () => void;
  /** BCP 47 locale. */
  locale?: string;
  /** Chart copy. */
  chartLabels?: Partial<ChartLabels>;
  /** Card copy. */
  labels?: Partial<VizCardLabels>;
}

const FRAME =
  'h-full w-full overflow-hidden rounded-[20px] border border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[var(--sh)]';

/** The chart candidate a forced type uses: bars prefer one with a measure, as the rules do. */
const forced = (cands: ChartCandidate[], type: 'line' | 'bar'): ChartCandidate | undefined =>
  type === 'bar'
    ? cands.find((c) => c.type === 'bar' && c.y) || cands.find((c) => c.type === 'bar')
    : cands.find((c) => c.type === 'line');

/**
 * A visual card: key numbers and charts drawn by AutoChart from a table, with the chart type switch, the model's
 * sentence, the source line and an empty state for a missing or empty table. 20 px radius, 52 px header, 16 px padding.
 */
export const VizCard = forwardRef<HTMLDivElement, VizCardProps>(function VizCard(
  {
    table,
    title,
    spec,
    chart = 'auto',
    onChartChange,
    dataKey: key,
    picking,
    folded,
    onSelectSource,
    onAskAgain,
    locale,
    chartLabels,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const L = useMemo(() => ({ ...VIZ_CARD_LABELS, ...labels }), [labels]);
  const chartTable = useMemo(() => (table ? chartTableOf(table) : null), [table]);
  const profile = useMemo(() => (chartTable ? profileColumns(chartTable) : null), [chartTable]);
  const cands = useMemo(() => (profile ? candidates(profile) : null), [profile]);
  const [picked, setPicked] = useState<ChartSpec | null>(null);
  const forcedSpec = useMemo<ChartSpec | null>(() => {
    if (chart === 'auto' || !profile || !cands) return null;
    const one = forced(cands.charts, chart);
    if (!one) return null;
    const base = pickChart(profile, cands);
    return { ...(spec ?? base), title: spec?.title ?? base.title, charts: [one.id], by: 'you' };
  }, [chart, profile, cands, spec]);
  const hasLine = !!cands?.charts.some((c) => c.type === 'line');
  const hasBar = !!cands?.charts.some((c) => c.type === 'bar');

  const empty = (text: string, hint?: ReactNode) => (
    <div
      ref={ref}
      data-jk="viz-card"
      data-state="empty"
      className={cx('flex flex-col items-center justify-center gap-1 rounded-[20px] p-6 text-center', FRAME, className)}
      {...rest}
    >
      <ChartColumn size={20} className="text-[color:var(--mute)]" aria-hidden />
      <b className="text-[14px] text-ink">{title || spec?.title || L.visual}</b>
      <span className="text-[13px] text-[color:var(--mute)]">{text}</span>
      {hint && <span className="text-[12px] text-[color:var(--mute)]">{hint}</span>}
    </div>
  );
  if (table === null) return empty(L.orphan);
  if (!table) return empty(L.noSource, L.noSourceHint);
  if (!table.rows.length) return empty(L.noRows);

  const stale = !!key && !!chartTable && key !== dataKey(chartTable);
  const active = forcedSpec ?? (chart === 'auto' ? spec : null);
  const shown = active ?? picked;
  const insight = chart === 'auto' ? spec?.insight : forcedSpec?.insight;
  const by = forcedSpec
    ? L.pickedByYou
    : shown?.by === 'jody' || shown?.by === 'model'
      ? L.pickedByJody
      : L.pickedByRules;
  const heading = title || spec?.title || table.title || L.visual;

  return (
    <div
      ref={ref}
      data-jk="viz-card"
      data-state="ready"
      data-chart={chart}
      className={cx('viz flex flex-col', FRAME, className)}
      {...rest}
    >
      <div data-jk-part="body" data-scroll="" className="min-h-0 flex-1 overflow-y-auto px-4">
        <div className="flex h-[52px] flex-none items-center gap-2">
          <ChartColumn size={16} className="flex-none text-[color:var(--mute)]" aria-hidden />
          <b className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{heading}</b>
          {picking && <span className="flex-none text-[12px] text-[color:var(--mute)]">{L.picking}</span>}
          {onChartChange && !folded && (
            <Segmented<VizChartType>
              data-nodrag=""
              size="sm"
              aria-label={L.chartType}
              value={chart}
              onChange={onChartChange}
              options={[
                { value: 'auto', label: L.auto },
                { value: 'line', label: L.line, disabled: !hasLine },
                { value: 'bar', label: L.bar, disabled: !hasBar },
              ]}
            />
          )}
        </div>
        {!folded && (
          <>
            {insight && (
              <p className="m-0 mb-3 line-clamp-3 flex-none text-[13.5px] leading-snug text-ink">
                {insight}
                {stale && <span className="text-[color:var(--mute)]"> {L.stale}</span>}
              </p>
            )}
            <AutoChart
              table={chartTable!}
              spec={active}
              locale={locale}
              labels={chartLabels}
              onResolve={(c) =>
                setPicked((p) =>
                  p && p.kpis.join() === c.spec.kpis.join() && p.charts.join() === c.spec.charts.join() ? p : c.spec,
                )
              }
            />
          </>
        )}
      </div>
      {!folded && (
        <div
          data-jk-part="footer"
          data-nodrag=""
          className="mx-4 mb-3 mt-4 flex flex-none items-center gap-2 border-t border-[color:var(--pline)] pt-2.5 text-[12px] text-[color:var(--mute)]"
        >
          {onSelectSource ? (
            <button
              type="button"
              className="focus-ring flex items-center gap-1 truncate rounded-[7px] px-1.5 py-0.5 hover:bg-[color:var(--panel2)] hover:text-ink"
              onClick={onSelectSource}
              title={L.selectSource}
            >
              <Table2 size={13} aria-hidden /> {L.from(table.title || L.table, table.rows.length)}
            </button>
          ) : (
            <span className="flex items-center gap-1 truncate px-1.5 py-0.5">
              <Table2 size={13} aria-hidden /> {L.from(table.title || L.table, table.rows.length)}
            </span>
          )}
          <span data-jk-part="picked-by" className="ml-auto truncate">
            {by}
          </span>
          {onAskAgain && (
            <button
              type="button"
              className="focus-ring flex flex-none items-center gap-1 rounded-[7px] px-1.5 py-0.5 text-ink hover:bg-[color:var(--panel2)] disabled:opacity-50"
              onClick={onAskAgain}
              disabled={!!picking}
              title={L.askHint}
            >
              <RotateCw size={12} aria-hidden /> {stale ? L.update : L.ask}
            </button>
          )}
        </div>
      )}
    </div>
  );
});
