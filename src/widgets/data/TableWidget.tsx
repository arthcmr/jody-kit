// The table data widget's read-only renderer: jody-app's widget `table` (renderers/index.jsx:181-192) drawn with the
// table module's SimpleTable, plus the widget state bodies (loading, error, empty).
import { SimpleTable } from '../../table';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** A row: cells in column order, or an object whose values are the cells. */
export type TableWidgetRow = ReadonlyArray<unknown> | Readonly<Record<string, unknown>>;

export interface TableWidgetLabels {
  /** Default "No rows yet." */
  empty?: string;
}

export interface TableWidgetProps extends WidgetStateProps {
  /** Column headings. */
  columns?: ReadonlyArray<unknown>;
  /** Rows. */
  rows: ReadonlyArray<TableWidgetRow>;
  /** Most rows shown. Default 12. */
  maxRows?: number;
  /** Accessible name of the table. */
  caption?: string;
  /** Copy. */
  labels?: TableWidgetLabels;
}

const text = (v: unknown): string => String(v ?? '');
const cellsOf = (r: TableWidgetRow): string[] => (Array.isArray(r) ? [...r] : Object.values(r)).map(text);

/** A small read-only table: muted heads, hairline rows, first 12 rows. */
export function TableWidget({ columns, rows, maxRows = 12, caption, labels, ...st }: TableWidgetProps) {
  const empty = widgetStateBody(st, !rows.length, labels?.empty ?? 'No rows yet.', 'table');
  if (empty) return empty;
  return (
    <SimpleTable
      data-jk="widget-table"
      data-state="ready"
      className={st.className}
      columns={columns?.map(text)}
      rows={rows.map(cellsOf)}
      maxRows={maxRows}
      label={caption}
    />
  );
}
