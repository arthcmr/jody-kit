import { cx } from '../internal/cx';

export interface ChartTableProps {
  /** Table name, read by assistive tech. */
  caption: string;
  /** Column headers. The first describes the row header column. */
  headers: string[];
  /** Rows of cells; the first cell of each row is its header. */
  rows: (string | number)[][];
  /** Show it on screen. Off by default: the table is then visually hidden but still in the page. */
  visible?: boolean;
  className?: string;
}

/** The data behind a chart as a real table: the accessible fallback, and a visible view when `visible` is set. */
export function ChartTable({ caption, headers, rows, visible = false, className }: ChartTableProps) {
  return (
    <table data-jk="chart-table" data-visible={visible ? 'true' : 'false'} className={cx('jk-chart-table', className)}>
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((h, i) => (
            <th key={i} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, ri) => (
          <tr key={ri}>
            {r.map((c, ci) =>
              ci === 0 ? (
                <th key={ci} scope="row">
                  {c}
                </th>
              ) : (
                <td key={ci}>{c}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
