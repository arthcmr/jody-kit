import { MoreHorizontal } from 'lucide-react';
import { InlineEdit } from '../../primitives/InlineEdit';
import { Menu } from '../../overlays/Menu';
import type { MenuEntry } from '../../overlays/MenuParts';
import { cx } from '../../internal/cx';
import { ON_TINT, cellLook } from './tones';

export interface FrameCellLabels {
  /** Accessible name of the label rename field. */
  columnName: string;
  /** Hover hint on the label. */
  renameHint: string;
  /** Accessible name of the column menu button. */
  columnMenu: (label: string) => string;
}

export interface FrameCellProps {
  /** Cell index (row by row). */
  index: number;
  /** Label pill text. */
  label: string;
  /** Hint after the label. */
  hint?: string;
  /** Tone color (a template tint). */
  tint: string;
  /** Cards in the cell (the count pill shows above 0). */
  count: number;
  /** Lit while a card is dragged over it. */
  hot: boolean;
  /** Pill text while hot ("Drop in Doing"). */
  dropLabel?: string;
  /** Label is being renamed. */
  renaming: boolean;
  /** Start or stop renaming. */
  onRenaming: (on: boolean) => void;
  /** Commit a new label. */
  onRename: (label: string) => void;
  /** Column menu entries; no menu when empty or undefined. */
  menu?: MenuEntry[];
  labels: FrameCellLabels;
}

/** One cell (a column in Kanban) of a template frame: tinted box, label pill, hint, count (items/Frame.jsx:74-101). */
export function FrameCell({
  index,
  label,
  hint,
  tint,
  count,
  hot,
  dropLabel,
  renaming,
  onRenaming,
  onRename,
  menu,
  labels,
}: FrameCellProps) {
  return (
    <div
      data-jk-part="cell"
      data-index={index}
      data-hot={hot ? '' : undefined}
      className="jk-frame-cell relative rounded-[16px] border border-solid transition-[background-color,border-color,box-shadow] duration-150"
      style={cellLook(tint, hot)}
    >
      <div data-jk-part="cell-head" className="absolute left-3 right-3 top-3 flex items-center gap-2">
        {renaming ? (
          <InlineEdit
            editing
            value={label}
            label={labels.columnName}
            maxLength={60}
            onCommit={onRename}
            onEditingChange={(on) => !on && onRenaming(false)}
            inputClassName="!h-[26px] w-[160px] !rounded-[8px] !border-2 !px-2 !text-[12.5px] font-semibold"
          />
        ) : (
          <button
            type="button"
            data-nodrag
            data-jk-part="label"
            className="jk-tag focus-ring pointer-events-auto shrink-0 cursor-text border-0"
            style={{ background: tint, color: ON_TINT }}
            title={labels.renameHint}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onRenaming(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'F2') {
                e.preventDefault();
                onRenaming(true);
              }
            }}
          >
            {label || ' '}
          </button>
        )}
        {hint && !renaming ? (
          <span className="min-w-0 truncate text-[12.5px] text-[color:var(--mute)]">{hint}</span>
        ) : null}
        {count > 0 && (
          <em
            data-jk-part="count"
            className="ml-auto rounded-full border border-[color:var(--pline)] px-2 text-[12px] not-italic text-[color:var(--mute)]"
          >
            {count}
          </em>
        )}
        {menu && menu.length > 0 && (
          <Menu
            items={menu}
            placement="bottom-end"
            aria-label={labels.columnMenu(label)}
            trigger={({ open, ...t }) => (
              <button
                {...t}
                type="button"
                data-nodrag
                data-jk-part="column-menu"
                aria-label={labels.columnMenu(label)}
                className={cx(
                  'jk-frame-colmenu focus-ring pointer-events-auto grid h-6 w-6 shrink-0 place-items-center rounded-[7px] text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink',
                  count > 0 ? '-ml-1' : 'ml-auto',
                  open && 'is-open',
                )}
              >
                <MoreHorizontal size={15} />
              </button>
            )}
          />
        )}
      </div>
      {hot && dropLabel ? (
        <span
          data-jk-part="drop-pill"
          className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold shadow-card"
          style={{ background: tint, color: ON_TINT }}
        >
          {dropLabel}
        </span>
      ) : null}
    </div>
  );
}
