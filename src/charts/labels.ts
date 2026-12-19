// Strings the charts show or announce. Pass `labels` to translate or reword; English defaults.

export interface ChartLabels {
  /** Shown when there is nothing to draw. */
  empty: string;
  /** Announced while loading. */
  loading: string;
  /** Added to the date of a period that is not over. */
  soFar: string;
  /** Tooltip heading for a week. */
  weekOf: (date: string) => string;
  /** Total row in stacked tooltips and the donut centre. */
  total: string;
  /** First column of the data table when x values are categories. */
  category: string;
  /** First column of the data table when x values are dates. */
  period: string;
  /** Share column of the donut data table. */
  share: string;
  /** Keyboard hint read with the chart. */
  navigate: string;
  /** Legend button name. */
  toggleSeries: (name: string, hidden: boolean) => string;
  /** Name of the legend. */
  series: string;
  /** Name of the data table. */
  tableCaption: (label: string) => string;
  /** "vs previous week" on a key number. */
  vsPrevious: (delta: string, period: string) => string;
  /** "of" fallback on a key number, for example "3 of 10". */
  rowsCount: (n: number) => string;
  /** Summary of a line or bar chart for assistive tech. */
  summary: (label: string, detail: string) => string;
}

export const DEFAULT_LABELS: ChartLabels = {
  empty: 'No data to show',
  loading: 'Loading chart',
  soFar: 'so far',
  weekOf: (d) => `Week of ${d}`,
  total: 'Total',
  category: 'Category',
  period: 'Period',
  share: 'Share',
  series: 'Series',
  navigate: 'Use the arrow keys to move between points.',
  toggleSeries: (name, hidden) => (hidden ? `Show ${name}` : `Hide ${name}`),
  tableCaption: (label) => `${label}, data table`,
  vsPrevious: (delta, period) => `${delta} vs previous ${period}`,
  rowsCount: (n) => `${n} rows`,
  summary: (label, detail) => `${label}: ${detail}`,
};

/** Merges a partial `labels` prop over the defaults. */
export function resolveLabels(labels?: Partial<ChartLabels>): ChartLabels {
  return labels ? { ...DEFAULT_LABELS, ...labels } : DEFAULT_LABELS;
}
