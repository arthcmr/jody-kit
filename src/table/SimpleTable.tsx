import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';

/** A row: an array of cells, or an object whose values are the cells in order. */
export type SimpleTableRow = readonly ReactNode[] | Readonly<Record<string, ReactNode>>;

/** Strings in SimpleTable. */
export interface SimpleTableLabels {
  /** Shown with no rows. */
  empty: string;
  /** Footer when rows are cut off. */
  more: (n: number) => string;
  /** Loading announcement. */
  loading: string;
}

const LABELS: SimpleTableLabels = {
  empty: 'No rows yet.',
  more: (n) => `+ ${n} more`,
  loading: 'Loading',
};

/** Props for SimpleTable. */
export interface SimpleTableProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Header cells. Omit for a table without a header. */
  columns?: readonly ReactNode[];
  /** Rows. */
  rows: readonly SimpleTableRow[];
  /** Rows drawn before the "+ n more" footer. Default 12 (the widget renderer's cap). */
  maxRows?: number;
  /** Accessible name for the table. */
  label?: string;
  /** Shows placeholder rows. */
  loading?: boolean;
  /** Shows an error message instead of rows. */
  error?: ReactNode;
  /** Strings, English by default. */
  labels?: Partial<SimpleTableLabels>;
}

const cellsOf = (r: SimpleTableRow): ReactNode[] => (Array.isArray(r) ? [...r] : Object.values(r));
const show = (v: ReactNode): ReactNode =>
  v === null || v === undefined || typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string'
    ? String(v ?? '')
    : v;

/**
 * A static, compact table: jody-app's widget `table` renderer (12px text, quiet header, hairline row rules), with a
 * row cap and a "+ n more" footer.
 */
export const SimpleTable = forwardRef<HTMLDivElement, SimpleTableProps>(function SimpleTable(
  { columns, rows, maxRows = 12, label, loading = false, error, labels, className, ...rest },
  ref,
) {
  const L = { ...LABELS, ...labels };
  if (error)
    return (
      <div
        ref={ref}
        data-jk="simple-table"
        role="alert"
        className={cx('px-3 pb-3 text-[13px] text-loss', className)}
        {...rest}
      >
        {error}
      </div>
    );
  if (!loading && !rows.length)
    return (
      <div
        ref={ref}
        data-jk="simple-table"
        className={cx(
          'grid h-full min-h-[80px] place-items-center px-6 pb-4 text-center text-[13px] text-ink-3',
          className,
        )}
        {...rest}
      >
        {L.empty}
      </div>
    );
  const cap = Math.max(0, maxRows);
  const shown = rows.slice(0, cap);
  const hidden = rows.length - shown.length;
  return (
    <div
      ref={ref}
      data-jk="simple-table"
      className={cx('overflow-auto px-3 pb-3', className)}
      aria-busy={loading || undefined}
      {...rest}
    >
      <table className="w-full text-left text-[12px]" aria-label={label}>
        {columns && (
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={i} scope="col" className="py-1 pr-2 font-medium text-ink-3">
                  {show(c)}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {loading
            ? [0, 1, 2].map((i) => (
                <tr key={i} className="border-t border-line/60">
                  {Array.from({ length: Math.max(1, columns?.length ?? 3) }, (_, j) => (
                    <td key={j} className="py-1 pr-2">
                      <span className="skeleton block h-3 w-3/4 rounded-[4px]" aria-hidden />
                    </td>
                  ))}
                </tr>
              ))
            : shown.map((r, i) => (
                <tr key={i} className="border-t border-line/60">
                  {cellsOf(r).map((c, j) => (
                    <td key={j} className="py-1 pr-2 text-ink">
                      {show(c)}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {loading && (
        <span className="sr-only" role="status">
          {L.loading}
        </span>
      )}
      {!loading && hidden > 0 && (
        <div data-jk-part="more" className="pt-1.5 text-[11.5px] text-ink-3">
          {L.more(hidden)}
        </div>
      )}
    </div>
  );
});
