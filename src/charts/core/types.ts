// Shared types for chart data and chart picking.
import type { Grain, ValueUnit } from './format';

/** A column of the table that charts read. Same shape as the table fixtures: `{ id, name, kind }`. */
export interface ChartDataColumn {
  id: string;
  name: string;
  /** `check` marks a checkbox column. Other kinds are inferred from the cells. */
  kind?: string;
}

/** A row: cells by column id. Strings that start with "=" are read as simple formulas (see `evalFormula`). */
export interface ChartDataRow {
  id?: string;
  cells: Record<string, unknown>;
}

/** What `profileColumns`, `AutoChart` and the pickers read. */
export interface ChartDataTable {
  title?: string;
  columns: ChartDataColumn[];
  rows: ChartDataRow[];
}

export type ColumnRole = 'empty' | 'category' | 'time' | 'measure' | 'text';

export interface ProfiledColumn {
  id: string;
  name: string;
  index: number;
  filled: number;
  role: ColumnRole;
  /** Category: a checkbox column (Yes and No). */
  check?: boolean;
  /** Category: number of distinct values. */
  distinct?: number;
  /** Category: most common values, descending. */
  top?: { v: string; n: number }[];
  /** Category: its name says status, stage, state, progress or phase. */
  status?: boolean;
  /** Time: finest resolution of the data itself. */
  res?: Grain;
  /** Time: values are plain years such as 2024. */
  years?: boolean;
  /** Time: day-first dates (31/1/2026). */
  dayFirst?: boolean;
  min?: number;
  max?: number;
  /** Measure: what it counts. */
  unit?: ValueUnit;
  /** Measure: currency prefix such as `$`. */
  currency?: string | null;
  sum?: number;
  mean?: number;
  count?: number;
}

/** Result of `profileColumns`. */
export interface TableProfile {
  title: string;
  /** Number of rows. */
  rows: number;
  columns: ProfiledColumn[];
  /** Cell values as shown (formulas worked out), rows by columns. */
  vals: (string | number | boolean)[][];
}

export interface TimePoint {
  /** Start of the period, epoch ms in UTC. */
  t: number;
  v: number;
  /** The period is not over yet ("so far"). */
  partial?: boolean;
}

export interface TimeSeries {
  grain: Grain;
  agg?: 'sum' | 'avg' | 'count';
  points: TimePoint[];
}

export interface CategoryBar {
  label: string;
  v: number;
  /** Rows behind the bar. */
  n: number;
  /** The folded "Other (n)" bar. */
  other?: boolean;
}

export interface CategoryBars {
  agg?: 'sum' | 'avg' | 'count';
  bars: CategoryBar[];
}

export type KpiKind = 'latest' | 'sum' | 'avg' | 'share' | 'rows';

export interface KpiCandidate {
  id: string;
  kind: KpiKind;
  measure?: string;
  time?: string;
  grain?: Grain;
  cat?: string;
  value?: string;
  label: string;
  unit?: ValueUnit;
  currency?: string | null;
  /** Plain-text value for a person or a model to read. */
  text?: string;
}

export interface ChartCandidate {
  id: string;
  type: 'line' | 'bar';
  /** Time column (line) or category column (bar). */
  x: string;
  /** Measure column, or `null` to count rows. */
  y: string | null;
  label: string;
  text?: string;
  ok?: boolean;
}

export interface Candidates {
  kpis: KpiCandidate[];
  charts: ChartCandidate[];
}

export interface KpiResult {
  value: number | null;
  prev?: number | null;
  period?: Grain;
  at?: number;
  full?: boolean;
  spark?: number[];
  of?: string;
}

/** A choice of key numbers and charts, by candidate id. Same shape the app stores. */
export interface ChartSpec {
  title?: string;
  insight?: string | null;
  kpis: string[];
  charts: string[];
  by?: 'rules' | 'model' | string;
}
