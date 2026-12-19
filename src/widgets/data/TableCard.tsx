// The board's table card (jody-app tables/TableCard.jsx): the table's name on the row you drag it by (double-click
// renames), its row count, Fit to content and Visualize, and the editable grid (the table module's DataGrid) in a
// bordered well. Pure and controlled: the board declaration in tableVizDefs.tsx stores the data on the item.
import { forwardRef, useMemo, useState, type HTMLAttributes } from 'react';
import { ChartColumn, Table2 } from 'lucide-react';
import { cx } from '../../internal/cx';
import { DataGrid, type DataGridClipboard, type DataGridLabels, type TableChange } from '../../table';
import type { MakeId, TableData } from '../../table';

/** Every visible string of the table card. */
export interface TableCardLabels {
  /** Title when the table has none. Default "Table". */
  table: string;
  /** Accessible name of the rename field. Default "Table name". */
  renameField: string;
  /** Tooltip of the name. Default "Double-click to rename". */
  renameHint: string;
  /** Default "Fit to content". */
  fit: string;
  /** Tooltip of the fit button. */
  fitHint: string;
  /** Default "Visualize". */
  visualize: string;
  /** Tooltip of the visualize button. */
  visualizeHint: string;
  /** Row count, "1 row", "6 rows". */
  rows: (n: number) => string;
}

/** English copy. */
export const TABLE_CARD_LABELS: TableCardLabels = {
  table: 'Table',
  renameField: 'Table name',
  renameHint: 'Double-click to rename',
  fit: 'Fit to content',
  fitHint: 'Size the table to its rows and columns again',
  visualize: 'Visualize',
  visualizeHint: 'Turn this table into key numbers and charts',
  rows: (n) => `${n} row${n === 1 ? '' : 's'}`,
};

/** TableCard: a long table stays a window (fitting hundreds of rows would make it huge): jody-app D-80. */
export const FIT_MAX_ROWS = 40;

export interface TableCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'title'> {
  /** The table. `title` is the name in the header. */
  table: TableData;
  /** The user sized the card by hand: the grid scrolls inside it and "Fit to content" shows. */
  sized?: boolean;
  /** No editing. */
  readOnly?: boolean;
  /** Show only the header row. */
  folded?: boolean;
  /** Called with the next table and what changed (cell edits, rows, columns, paste, sort, resize ...). */
  onChange?: (next: TableData, change: TableChange) => void;
  /** Called with the new name (trimmed, at most 80 characters, never empty). */
  onTitleChange?: (title: string) => void;
  /** Size the card to its table again. Without it the button is not shown. */
  onFit?: () => void;
  /** Ask the host for key numbers and charts. Without it the button is not shown. */
  onVisualize?: () => void;
  /** Makes ids for new rows and columns. */
  makeId?: MakeId;
  /** Clipboard callbacks for the grid. */
  clipboard?: DataGridClipboard;
  /** Locale for numbers and dates. */
  locale?: string;
  /** ISO currency for currency columns. */
  currency?: string;
  /** Grid copy. */
  gridLabels?: Partial<DataGridLabels>;
  /** Card copy. */
  labels?: Partial<TableCardLabels>;
}

function Title({ title, onChange, L }: { title: string; onChange?: (t: string) => void; L: TableCardLabels }) {
  const [edit, setEdit] = useState(false);
  if (edit && onChange)
    return (
      <input
        data-nodrag=""
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        defaultValue={title}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => {
          onChange(e.currentTarget.value.trim().slice(0, 80) || title);
          setEdit(false);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
        }}
        className="focus-ring h-8 min-w-0 flex-1 rounded-[8px] bg-[color:var(--panel2)] px-2 text-[15px] font-semibold text-ink outline outline-2 outline-[color:var(--acc)]"
        aria-label={L.renameField}
      />
    );
  return (
    <b
      data-jk-part="title"
      className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink"
      onDoubleClick={
        onChange
          ? (e) => {
              e.stopPropagation();
              setEdit(true);
            }
          : undefined
      }
      title={onChange ? L.renameHint : undefined}
    >
      {title}
    </b>
  );
}

const SMALL_BTN =
  'focus-ring flex flex-none items-center gap-1 rounded-[8px] px-2 py-1 text-[12px] hover:bg-[color:var(--panel2)]';

/**
 * A table on the board: jody-app's card chrome (16 px radius, 52 px header row, 8 px padding) around an editable
 * DataGrid with formulas, column menus, add row and column, and paste.
 */
export const TableCard = forwardRef<HTMLDivElement, TableCardProps>(function TableCard(
  {
    table,
    sized = false,
    readOnly,
    folded,
    onChange,
    onTitleChange,
    onFit,
    onVisualize,
    makeId,
    clipboard,
    locale,
    currency,
    gridLabels,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const L = useMemo(() => ({ ...TABLE_CARD_LABELS, ...labels }), [labels]);
  const title = table.title || L.table;
  return (
    <div
      ref={ref}
      data-jk="table-card"
      data-sized={sized ? '' : undefined}
      className={cx(
        'flex h-full w-full flex-col overflow-hidden rounded-[16px] border border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[var(--sh)]',
        className,
      )}
      style={{ padding: '0 8px 8px' }}
      {...rest}
    >
      <div data-jk-part="header" className="flex h-[52px] flex-none items-center gap-2 px-2">
        <Table2 size={16} className="flex-none text-[color:var(--mute)]" aria-hidden />
        <Title title={title} onChange={readOnly ? undefined : onTitleChange} L={L} />
        {sized && onFit && table.rows.length <= FIT_MAX_ROWS && (
          <button
            type="button"
            data-nodrag=""
            onClick={onFit}
            className={cx(SMALL_BTN, 'text-[color:var(--mute)] hover:text-ink')}
            title={L.fitHint}
          >
            {L.fit}
          </button>
        )}
        <span data-jk-part="count" className="flex-none text-[12px] text-[color:var(--mute)]">
          {L.rows(table.rows.length)}
        </span>
        {onVisualize && (
          <button
            type="button"
            data-nodrag=""
            onClick={onVisualize}
            className={cx(SMALL_BTN, 'text-ink')}
            title={L.visualizeHint}
          >
            <ChartColumn size={13} aria-hidden /> {L.visualize}
          </button>
        )}
      </div>
      {!folded && (
        <DataGrid
          table={table}
          readOnly={readOnly}
          onChange={readOnly ? undefined : onChange}
          makeId={makeId}
          clipboard={clipboard}
          locale={locale}
          currency={currency}
          labels={gridLabels}
          className="min-h-0 flex-1 overflow-visible rounded-[10px] border border-[color:var(--pline)]"
        />
      )}
    </div>
  );
});
