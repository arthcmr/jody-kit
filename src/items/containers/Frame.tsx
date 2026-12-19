import { useState, type CSSProperties } from 'react';
import { Plus } from 'lucide-react';
import type { DropPreview } from '../../board/core/types';
import type { WidgetRenderProps } from '../../board/react/defs';
import {
  FRAME,
  addColumnOps,
  cellCounts,
  colFr,
  dropLabel,
  frameModelOf,
  isDoneCell,
  removeColumnOps,
  renameColumnOps,
  rowFr,
  setDoneColumnOps,
  type CellsLabels,
} from '../../board/core/layout/cells';
import { InlineEdit } from '../../primitives/InlineEdit';
import type { MenuEntry } from '../../overlays/MenuParts';
import { cx } from '../../internal/cx';
import { useDropPreview } from './context';
import { FrameCell } from './FrameCell';
import { toneColor } from './tones';
import type { FrameItem } from './types';

export interface FrameLabels extends CellsLabels {
  /** Title bar hint. */
  moveHint: string;
  /** Hint on the title and the labels. */
  renameHint: string;
  /** Accessible name of the title rename field. */
  name: string;
  /** Accessible name of a label rename field. */
  columnName: string;
  /** Accessible name of a column menu button. */
  columnMenu: (label: string) => string;
  rename: string;
  doneColumn: string;
  addLeft: string;
  addRight: string;
  remove: string;
  /** The "+" at the right edge. */
  addColumn: string;
  /** Label of a new column. */
  newColumn: string;
  /** Undo labels. */
  undoAdd: string;
  undoRemove: string;
  undoRename: string;
  undoDone: string;
}

export const FRAME_LABELS: FrameLabels = {
  moveHint: 'Drag to move it, with the cards inside',
  renameHint: 'Double-click to rename',
  name: 'Name',
  columnName: 'Column name',
  columnMenu: (l) => `${l || 'Column'} options`,
  rename: 'Rename',
  doneColumn: 'Done column',
  addLeft: 'Add a column to the left',
  addRight: 'Add a column to the right',
  remove: 'Remove column',
  addColumn: 'Add a column',
  newColumn: 'New column',
  undoAdd: 'Add column',
  undoRemove: 'Remove column',
  undoRename: 'Rename column',
  undoDone: 'Done column',
};

export interface FrameProps extends WidgetRenderProps<FrameItem> {
  /** Drop preview over this frame. Default: read from ContainerViewProvider. */
  drop?: DropPreview | null;
  /** Show the column controls (rename, menu, "+"). Default true. */
  editable?: boolean;
  /** Visible strings. */
  labels?: Partial<FrameLabels>;
  /** Extra classes on the root. */
  className?: string;
}

/**
 * A template frame (Kanban and the other templates; items/Frame.jsx): white rounded box, a 64 px title bar, and labelled
 * tinted cells. Cards are separate board items placed by the core `cells` layout. New (JK-33): rename a column on its
 * label, add or remove one from its menu or the "+" at the right edge; the Done column is a cell property (JK-34).
 */
export function Frame({ item, api, drop, editable = true, labels: lp, className }: FrameProps) {
  const L = { ...FRAME_LABELS, ...lp };
  const m = frameModelOf(item);
  const cols = colFr(m);
  const rows = rowFr(m);
  const n = cols.length * rows.length;
  const counts = cellCounts(m, api.children);
  const pv = useDropPreview(item.id, drop);
  const hot = pv && typeof pv.slot === 'number' ? pv.slot : -1;
  const [renaming, setRenaming] = useState<number | null>(null);
  const [titleEdit, setTitleEdit] = useState(false);
  const editingTitle = titleEdit || api.editing;
  const title = item.data.title ?? '';

  const apply = (ops: ReturnType<typeof addColumnOps>, label: string) => {
    if (ops.length) api.apply(ops, label);
  };
  const addAt = (at: number) => {
    apply(addColumnOps(item, m, api.children, { label: L.newColumn, tone: 'grey' }, at), L.undoAdd);
    setRenaming(at);
  };
  const menuFor = (i: number): MenuEntry[] => {
    const c = i % m.cols;
    return [
      { id: 'rename', label: L.rename, onSelect: () => setRenaming(i) },
      {
        id: 'done',
        type: 'checkbox',
        label: L.doneColumn,
        checked: isDoneCell(m, i),
        onCheckedChange: (on) => apply(setDoneColumnOps(item, m, i, on, api.children), L.undoDone),
        closeOnSelect: true,
      },
      '-',
      { id: 'left', label: L.addLeft, onSelect: () => addAt(c) },
      { id: 'right', label: L.addRight, onSelect: () => addAt(c + 1) },
      '-',
      {
        id: 'remove',
        label: L.remove,
        danger: true,
        disabled: m.cols <= 1,
        onSelect: () => apply(removeColumnOps(item, m, api.children, c), L.undoRemove),
      },
    ];
  };

  const grid: CSSProperties = {
    top: FRAME.head,
    gridTemplateColumns: cols.map((f) => `minmax(0, ${f}fr)`).join(' '),
    gridTemplateRows: rows.map((f) => `minmax(0, ${f}fr)`).join(' '),
  };

  return (
    <div
      data-jk="frame"
      data-card="zone"
      data-tpl={item.data.tpl}
      data-selected={api.selected ? '' : undefined}
      className={cx('jk-frame absolute inset-0 rounded-[24px] bg-[color:var(--panel)]', className)}
    >
      <div
        data-jk-part="head"
        data-framehead
        className="pointer-events-auto flex cursor-grab items-center gap-3 border-b border-[color:var(--pline)] px-5"
        style={{ height: FRAME.head }}
        title={L.moveHint}
      >
        {editingTitle ? (
          <InlineEdit
            editing
            value={title}
            label={L.name}
            onCommit={(v) => api.update({ title: v }, { label: L.rename })}
            onEditingChange={(on) => {
              if (on) return;
              setTitleEdit(false);
              if (api.editing) api.setEditing(false);
            }}
            inputClassName="!h-10 flex-1 !rounded-[8px] !border-2 !px-2 !text-[20px] font-bold tracking-[-0.01em]"
          />
        ) : (
          <b
            data-jk-part="title"
            className="truncate text-[20px] font-bold tracking-[-0.01em] text-ink"
            title={L.renameHint}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setTitleEdit(true);
            }}
          >
            {title}
          </b>
        )}
      </div>
      <div data-jk-part="grid" className="absolute inset-x-0 bottom-0 grid gap-3 p-3" style={grid}>
        {Array.from({ length: n }, (_, i) => {
          const label = m.labels[i] ?? '';
          return (
            <FrameCell
              key={i}
              index={i}
              label={label}
              hint={m.hints?.[i]}
              tint={toneColor(m.tones?.[i])}
              count={counts[i] ?? 0}
              hot={hot === i}
              dropLabel={hot === i ? (pv?.label ?? dropLabel(m, i, L)) : undefined}
              renaming={editable && renaming === i}
              onRenaming={(on) => setRenaming(on && editable ? i : null)}
              onRename={(v) => apply(renameColumnOps(item, m, i, v), L.undoRename)}
              menu={editable ? menuFor(i) : undefined}
              labels={L}
            />
          );
        })}
      </div>
      {editable && (
        <button
          type="button"
          data-nodrag
          data-jk-part="add-column"
          className="jk-frame-add focus-ring"
          style={{ top: FRAME.head + (item.h - FRAME.head) / 2 }}
          aria-label={L.addColumn}
          title={L.addColumn}
          onClick={(e) => {
            e.stopPropagation();
            addAt(m.cols);
          }}
        >
          <Plus size={16} />
        </button>
      )}
    </div>
  );
}
