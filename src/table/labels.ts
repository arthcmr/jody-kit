import { COLUMN_KINDS, type ColumnKind } from './core/model';

/** Every visible or announced string in DataGrid, English defaults in DATA_GRID_LABELS. */
export interface DataGridLabels {
  /** Accessible name of the grid. */
  grid: string;
  /** Footer button that adds a row. */
  newRow: string;
  /** Header button that adds a column. */
  addColumn: string;
  /** The row-number column header. */
  rowNumber: string;
  /** Column options button. */
  columnOptions: (name: string) => string;
  /** Row number button. */
  rowOptions: (row: number) => string;
  /** Cell editor and checkbox. */
  cell: (column: string, row: number) => string;
  /** Column rename input. */
  renameInput: (name: string) => string;
  /** Resize handle tooltip. */
  resize: string;
  /** Menu names. */
  columnMenu: (name: string) => string;
  rowMenu: (row: number) => string;
  /** Column menu items. */
  rename: string;
  kinds: Record<ColumnKind, string>;
  sortAsc: string;
  sortDesc: string;
  insertLeft: string;
  insertRight: string;
  deleteColumn: string;
  /** Row menu items. */
  insertAbove: string;
  insertBelow: string;
  duplicate: string;
  deleteRow: string;
  deleteRows: (n: number) => string;
  /** Filter row. */
  filter: (name: string) => string;
  filterPlaceholder: Record<ColumnKind, string>;
  filterAny: string;
  filterChecked: string;
  filterUnchecked: string;
  /** Shown when filters hide every row. */
  noMatches: string;
  /** Loading announcement. */
  loading: string;
}

/** English defaults. */
export const DATA_GRID_LABELS: DataGridLabels = {
  grid: 'Table',
  newRow: 'New row',
  addColumn: 'Add a column',
  rowNumber: 'Row',
  columnOptions: (name) => `${name} column options`,
  rowOptions: (row) => `Row ${row} options`,
  cell: (column, row) => `${column}, row ${row}`,
  renameInput: (name) => `Rename ${name}`,
  resize: 'Drag to size the column',
  columnMenu: (name) => `${name} column`,
  rowMenu: (row) => `Row ${row}`,
  rename: 'Rename',
  kinds: { ...COLUMN_KINDS },
  sortAsc: 'Sort A to Z',
  sortDesc: 'Sort Z to A',
  insertLeft: 'Insert left',
  insertRight: 'Insert right',
  deleteColumn: 'Delete column',
  insertAbove: 'Insert above',
  insertBelow: 'Insert below',
  duplicate: 'Duplicate',
  deleteRow: 'Delete row',
  deleteRows: (n) => `Delete ${n} rows`,
  filter: (name) => `Filter ${name}`,
  filterPlaceholder: {
    text: 'Filter',
    number: '> 10, 5..20',
    currency: '> 100',
    percent: '>= 25',
    date: '> 2026-01-01',
    checkbox: 'Any',
  },
  filterAny: 'Any',
  filterChecked: 'Checked',
  filterUnchecked: 'Unchecked',
  noMatches: 'No rows match the filters',
  loading: 'Loading table',
};
