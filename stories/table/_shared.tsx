import { useState, type ReactNode } from 'react';
import { Table2 } from 'lucide-react';
import { createRng, tableData, type TableFixture } from 'jody-kit/fixtures';
import { DataGrid, type DataGridProps, type TableChange, type TableData } from 'jody-kit/table';

/** A fixture table as a kit table. */
export const fromFixture = (f: TableFixture): TableData => ({
  title: f.title,
  cols: f.columns.map((c) => ({ ...c })),
  rows: f.rows.map((r) => ({ id: r.id, cells: { ...r.cells } })),
});

/** The default orders table (6 rows, 6 columns, Total holds formulas). */
export const orders = (): TableData => fromFixture(tableData(6, 6));

/** A long synthetic table, seeded. */
export function bigTable(n = 5000): TableData {
  const rng = createRng(7);
  const regions = ['North', 'South', 'East', 'West', 'Central'];
  return {
    title: 'Events',
    cols: [
      { id: 'name', name: 'Name', kind: 'text', w: 180 },
      { id: 'region', name: 'Region', kind: 'text', w: 120 },
      { id: 'units', name: 'Units', kind: 'number', w: 100 },
      { id: 'price', name: 'Price', kind: 'currency', w: 110 },
      { id: 'total', name: 'Total', kind: 'currency', w: 120 },
      { id: 'ok', name: 'Paid', kind: 'checkbox', w: 80 },
    ],
    rows: Array.from({ length: n }, (_, i) => ({
      id: `e${i}`,
      cells: {
        name: `Order ${String(i + 1).padStart(4, '0')}`,
        region: regions[rng.int(0, 4)]!,
        units: String(rng.int(1, 50)),
        price: (rng.int(5, 400) + 0.99).toFixed(2),
        total: `=C${i + 1}*D${i + 1}`,
        ok: rng.int(0, 1) === 1,
      },
    })),
  };
}

/** jody-app's table card chrome (TableCard.jsx) around a stateful grid. */
export function TableCardShell({
  initial,
  height,
  width,
  onChange,
  children,
  ...grid
}: Omit<DataGridProps, 'table' | 'onChange'> & {
  initial: TableData;
  height?: number;
  width?: number;
  onChange?: (t: TableData, c: TableChange) => void;
  children?: ReactNode;
}) {
  const [t, setT] = useState(initial);
  return (
    <div
      className="flex flex-col overflow-hidden rounded-[16px] border border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[var(--sh)]"
      style={{ padding: '0 8px 8px', width, height }}
    >
      <div className="flex flex-none items-center gap-2 px-2" style={{ height: 52 }}>
        <Table2 size={16} className="flex-none text-[color:var(--mute)]" aria-hidden />
        <b className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{t.title || 'Table'}</b>
        <span className="flex-none text-[12px] text-[color:var(--mute)]">
          {t.rows.length} row{t.rows.length === 1 ? '' : 's'}
        </span>
      </div>
      <DataGrid
        {...grid}
        table={t}
        className="min-h-0 flex-1 overflow-visible rounded-[10px] border border-[color:var(--pline)]"
        onChange={
          grid.readOnly
            ? undefined
            : (next, change) => {
                setT(next);
                onChange?.(next, change);
              }
        }
      />
      {children}
    </div>
  );
}
