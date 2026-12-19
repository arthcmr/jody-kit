import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cx } from '../internal/cx';

/** One sticky or task as a list row. */
export interface ListViewRow {
  /** Stable id passed to the callbacks. */
  id: string;
  /** The text. Rows without text are not shown. */
  text: string;
  /** Quadrant (side list group) key, or null for "not sorted yet". */
  group?: string | null;
  /** Kanban column key. */
  column: string;
  /** CSS colour of the little swatch (the sticky colour). */
  color?: string;
}

/** A group of the side list (a quadrant). */
export interface ListViewGroup {
  /** Matches `ListViewRow.group`. `null` is the unsorted group. */
  key: string | null;
  /** Heading. */
  label: string;
  /** CSS colour of the dot before the heading. */
  dot?: string;
}

/** A kanban column. */
export interface ListViewColumn {
  /** Matches `ListViewRow.column`. */
  key: string;
  /** Heading. */
  label: string;
  /** Line shown when the column is empty. */
  empty?: string;
  /** Rows of this column get a "mark done" button on hover. */
  markable?: boolean;
}

/** The four columns jody-app uses. */
export const DEFAULT_LIST_COLUMNS: ListViewColumn[] = [
  { key: 'todo', label: 'To do', empty: 'Nothing waiting', markable: true },
  { key: 'jody', label: 'Jody is on it', empty: 'Hand a sticky to Jody' },
  { key: 'you', label: 'Needs you', empty: 'Nothing needs you' },
  { key: 'done', label: 'Done', empty: 'Nothing done yet' },
];

/** Visible strings of the list view. */
export interface ListViewLabels {
  region: string;
  groups: string;
  unsorted: string;
  empty: ReactNode;
  markDone: (text: string) => string;
  open: (text: string) => string;
}

const DEFAULT_LABELS: ListViewLabels = {
  region: 'List view',
  groups: 'By quadrant',
  unsorted: 'Not sorted yet',
  empty: 'Write a few stickies on the canvas and they show up here, sorted by quadrant.',
  markDone: (t) => `Mark done: ${t}`,
  open: (t) => t,
};

export interface ListViewProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The rows. */
  rows: ListViewRow[];
  /** The side list groups, in order. Rows without a matching group go to an "unsorted" group at the end. */
  groups?: ListViewGroup[];
  /** The kanban columns. Default: {@link DEFAULT_LIST_COLUMNS}. */
  columns?: ListViewColumn[];
  /** Called with a row id when it is picked: the app goes back to the board and flies to it. */
  onOpen: (id: string) => void;
  /** Called with a row id by the check button of a markable column. Without it there is no button. */
  onMarkDone?: (id: string) => void;
  /** Visible strings. */
  labels?: Partial<ListViewLabels>;
}

function Row({
  row,
  small,
  label,
  onOpen,
}: {
  row: ListViewRow;
  small?: boolean;
  label: string;
  onOpen: (id: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(row.id)}
      aria-label={label}
      data-jk-part="row"
      className={cx(
        'focus-ring flex w-full items-start gap-2 rounded-[10px] text-left transition',
        small ? 'px-2 py-1.5 hover:bg-paper-2' : 'border border-line bg-paper p-2.5 shadow-card hover:border-ink-4',
      )}
    >
      <span
        aria-hidden="true"
        className="mt-[3px] h-2.5 w-2.5 shrink-0 rounded-[3px] bg-paper-3 ring-1 ring-inset ring-ink/15"
        style={row.color ? { background: row.color } : undefined}
      />
      <span className="flex-1 text-[12.5px] leading-snug text-ink">{row.text}</span>
    </button>
  );
}

/**
 * The board as a list: stickies by quadrant in a side list and a four column kanban beside it. Fills its container, so it
 * is also the phone alternative to the canvas (the side list stacks above the columns).
 */
export const ListView = forwardRef<HTMLDivElement, ListViewProps>(function ListView(
  { rows, groups = [], columns = DEFAULT_LIST_COLUMNS, onOpen, onMarkDone, labels, className, ...rest },
  ref,
) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const shown = rows.filter((r) => r.text.trim());
  const side: ListViewGroup[] = groups.some((g) => g.key === null)
    ? groups
    : [...groups, { key: null, label: L.unsorted }];
  return (
    <div
      ref={ref}
      role="region"
      aria-label={L.region}
      data-jk="list-view"
      className={cx(
        'flex h-full min-h-0 flex-col gap-5 overflow-auto bg-canvas px-5 pb-24 pt-[84px] lg:flex-row lg:overflow-hidden',
        className,
      )}
      {...rest}
    >
      <aside
        aria-label={L.groups}
        data-scroll=""
        className="flex shrink-0 flex-col rounded-[18px] border border-line bg-paper p-2 lg:w-[280px] lg:overflow-auto"
      >
        {shown.length === 0 && <p className="m-0 p-3 text-[12.5px] leading-snug text-ink-3">{L.empty}</p>}
        {side.map((g) => {
          const list = shown.filter((r) => (r.group ?? null) === g.key);
          if (!list.length) return null;
          return (
            <section key={String(g.key)} className="mb-2" aria-label={g.label}>
              <h3 className="m-0 flex items-center gap-2 px-2 pb-1 pt-2 text-[12px] font-semibold text-ink-3">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-ink/30"
                  style={g.dot ? { background: g.dot } : undefined}
                />
                {g.label}
                <span className="ml-auto font-normal text-ink-4">{list.length}</span>
              </h3>
              {list.map((r) => (
                <Row key={r.id} row={r} small label={L.open(r.text)} onOpen={onOpen} />
              ))}
            </section>
          );
        })}
      </aside>
      <div
        data-scroll=""
        className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:overflow-auto xl:grid-cols-4"
      >
        {columns.map((c) => {
          const list = shown.filter((r) => r.column === c.key);
          return (
            <section
              key={c.key}
              aria-label={c.label}
              className="flex min-h-0 flex-col rounded-[18px] bg-paper-2/70 p-2"
            >
              <h3 className="m-0 flex items-center px-1.5 pb-2 pt-1 text-[13px] font-semibold text-ink">
                {c.label}
                <span className="ml-1.5 font-normal text-ink-4">{list.length}</span>
              </h3>
              <div className="flex flex-col gap-1.5">
                {list.map((r) => (
                  <div key={r.id} className="group relative">
                    <Row row={r} label={L.open(r.text)} onOpen={onOpen} />
                    {c.markable && onMarkDone && (
                      <button
                        type="button"
                        onClick={() => onMarkDone(r.id)}
                        aria-label={L.markDone(r.text)}
                        title="Mark done"
                        className="focus-ring absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-paper text-ink-4 opacity-0 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 coarse:opacity-100"
                      >
                        <Check size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
                {list.length === 0 && c.empty && <p className="m-0 px-1.5 py-3 text-[12px] text-ink-4">{c.empty}</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
});
