import { useMemo, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { cx } from '../internal/cx';
import { SearchField } from '../forms/SearchField';

/** A cell: `true` has it, `false` does not, `opt` is available but off by default, `gained` is new in the unified profile. */
export type CapabilityValue = boolean | 'opt' | 'gained';

export interface CapabilityColumn {
  /** Stable id: the capability name (resize, link, fold...). */
  id: string;
  /** Column heading. */
  label: string;
  /** Longer explanation, shown as a tooltip on the heading. */
  hint?: string;
}

export interface CapabilityRow {
  /** Stable id: the widget type. */
  id: string;
  /** Row heading. */
  label: string;
  /** Group the row belongs to (Cards, Zones...). Rows of one group sit together under a heading. */
  group?: string;
  /** Value per column id. A missing id counts as `false`. */
  caps: Readonly<Record<string, CapabilityValue | undefined>>;
}

export interface CapabilityTableProps {
  /** Capability flags, one per column. */
  columns: ReadonlyArray<CapabilityColumn>;
  /** Widget types, one per row. */
  rows: ReadonlyArray<CapabilityRow>;
  /** Makes boolean cells switchable (per-type settings). The cell becomes a toggle button. */
  onToggle?: (rowId: string, columnId: string, next: boolean) => void;
  /** Shows a filter field above the table. Default true when there are more than 8 rows. */
  filterable?: boolean;
  /** Shows the count of rows that have each capability in a footer row. Default true. */
  totals?: boolean;
  /** Accessible caption. */
  caption?: string;
  /** Visible strings. */
  labels?: {
    filter?: string;
    type?: string;
    total?: string;
    empty?: string;
    yes?: string;
    no?: string;
    opt?: string;
    gained?: string;
  };
  /** Extra classes on the wrapper. */
  className?: string;
}

const has = (v: CapabilityValue | undefined) => v === true || v === 'gained';

/** Matrix of widget types against capability flags. Data comes in as props; with `onToggle` the cells switch. */
export function CapabilityTable({
  columns,
  rows,
  onToggle,
  filterable,
  totals = true,
  caption = 'Capabilities by widget type',
  labels,
  className,
}: CapabilityTableProps) {
  const L = {
    filter: 'Filter types',
    type: 'Type',
    total: 'Total',
    empty: 'No matching types',
    yes: 'Has it',
    no: 'Does not have it',
    opt: 'Available, off by default',
    gained: 'Gained in the unified profile',
    ...labels,
  };
  const [q, setQ] = useState('');
  const showFilter = filterable ?? rows.length > 8;
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle
      ? rows.filter((r) => r.label.toLowerCase().includes(needle) || r.id.toLowerCase().includes(needle))
      : rows;
  }, [rows, q]);
  const groups = useMemo(() => {
    const out: Array<{ name: string | undefined; rows: CapabilityRow[] }> = [];
    for (const r of shown) {
      const last = out[out.length - 1];
      if (last && last.name === r.group) last.rows.push(r);
      else out.push({ name: r.group, rows: [r] });
    }
    return out;
  }, [shown]);
  const count = (colId: string) => rows.filter((r) => has(r.caps[colId])).length;
  const nameOf = (v: CapabilityValue | undefined) =>
    v === 'opt' ? L.opt : v === 'gained' ? L.gained : v ? L.yes : L.no;
  return (
    <div data-jk="capability-table" className={cx('text-ink', className)}>
      {showFilter ? (
        <div className="mb-2 max-w-[260px]">
          <SearchField label={L.filter} placeholder={L.filter} value={q} onChange={setQ} />
        </div>
      ) : null}
      <div
        role="region"
        aria-label={caption}
        tabIndex={0}
        className="focus-ring overflow-auto rounded-xl border border-line bg-paper"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-[12px]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 top-0 z-20 border-b border-line bg-paper px-3 py-2 text-[11.5px] font-semibold text-ink-3"
              >
                {L.type}
              </th>
              {columns.map((c) => (
                <th
                  key={c.id}
                  scope="col"
                  title={c.hint}
                  className="sticky top-0 z-10 whitespace-nowrap border-b border-line bg-paper px-2 py-2 text-center text-[11.5px] font-semibold text-ink-3"
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((g, gi) => (
            <tbody key={`${g.name ?? 'rows'}-${gi}`}>
              {g.name ? (
                <tr>
                  <th
                    scope="colgroup"
                    colSpan={columns.length + 1}
                    className="border-b border-line bg-paper-2 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-2"
                  >
                    {g.name}
                  </th>
                </tr>
              ) : null}
              {g.rows.map((r) => (
                <tr key={r.id} data-row={r.id} className="hover:bg-paper-2">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 whitespace-nowrap border-b border-line-2 bg-paper px-3 py-1.5 text-left text-[12.5px] font-medium"
                  >
                    {r.label}
                  </th>
                  {columns.map((c) => {
                    const v = r.caps[c.id];
                    const on = has(v);
                    const glyph =
                      v === 'opt' ? (
                        <span aria-hidden="true" className="text-[10px] font-semibold text-ink-3">
                          opt
                        </span>
                      ) : on ? (
                        <Check
                          size={14}
                          strokeWidth={2.4}
                          aria-hidden="true"
                          className={v === 'gained' ? 'text-jody-ink' : 'text-gain'}
                        />
                      ) : (
                        <Minus size={14} aria-hidden="true" className="text-ink-4" />
                      );
                    const switchable = !!onToggle && typeof v !== 'string';
                    return (
                      <td
                        key={c.id}
                        data-cap={c.id}
                        data-value={String(v ?? false)}
                        className="border-b border-line-2 px-2 py-1 text-center"
                      >
                        {switchable ? (
                          <button
                            type="button"
                            aria-pressed={on}
                            aria-label={`${r.label}, ${c.label}`}
                            onClick={() => onToggle?.(r.id, c.id, !on)}
                            className="tap focus-ring inline-grid h-7 w-7 place-items-center rounded-md hover:bg-paper-3"
                          >
                            {glyph}
                          </button>
                        ) : (
                          <span role="img" aria-label={nameOf(v)} className="inline-grid h-7 w-7 place-items-center">
                            {glyph}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
          {!shown.length ? (
            <tbody>
              <tr>
                <td colSpan={columns.length + 1} className="px-3 py-4 text-center text-ink-3">
                  {L.empty}
                </td>
              </tr>
            </tbody>
          ) : null}
          {totals && shown.length ? (
            <tfoot>
              <tr>
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-paper-2 px-3 py-1.5 text-left text-[11.5px] font-semibold text-ink-2"
                >
                  {L.total}
                </th>
                {columns.map((c) => (
                  <td key={c.id} className="bg-paper-2 px-2 py-1.5 text-center text-[11.5px] tabular-nums text-ink-2">
                    {count(c.id)}
                  </td>
                ))}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </div>
  );
}
