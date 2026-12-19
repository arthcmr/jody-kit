import type { ReactNode } from 'react';
import { Modal } from '../overlays';

/** One key of a shortcut: a key cap, or `{ text }` for a plain word like "drag" that is shown after a plus. */
export type ShortcutKey = string | { text: string };

/** One row of the shortcuts list. */
export interface ShortcutRow {
  /** What it does. */
  label: string;
  /** The keys, left to right. */
  keys: ReadonlyArray<ShortcutKey>;
}

/** The shortcuts jody-app lists today. */
export const DEFAULT_SHORTCUTS: ReadonlyArray<ShortcutRow> = [
  { label: 'Ask Jody', keys: ['/'] },
  { label: 'Talk to Jody', keys: ['M'] },
  { label: 'Command bar', keys: ['⌘K'] },
  { label: 'New sticky note', keys: ['N'] },
  { label: 'New text', keys: ['T'] },
  { label: 'Edit selected text', keys: ['Enter'] },
  { label: 'Delete selected', keys: ['Del'] },
  { label: 'Deselect and close', keys: ['Esc'] },
  { label: 'Undo and redo', keys: ['⌘Z', '⇧⌘Z'] },
  { label: 'Select, pan, draw', keys: ['V', 'H', 'D'] },
  { label: 'Select several', keys: [{ text: 'drag' }] },
  { label: 'Pan the board', keys: ['Space', { text: 'drag' }] },
  { label: 'Zoom', keys: ['⌘', { text: 'scroll' }] },
  { label: 'Fit board', keys: ['⇧1'] },
  { label: 'Zoom to 100%', keys: ['0'] },
  { label: 'Alignment guides on or off', keys: ['⇧G'] },
  { label: 'Chats with Jody', keys: ['⌘', '.'] },
  { label: 'Copy while dragging', keys: ['⌥ drag'] },
  { label: 'Record your screen for Jody', keys: ['⇧R'] },
  { label: 'While recording: pen, mark, stop', keys: ['⌥⇧D', '⌥⇧M', '⌥⇧R'] },
  { label: 'Centre the selection', keys: ['C'] },
  { label: 'Hide or show a sidebar', keys: ['[', ']'] },
  { label: 'More things to do', keys: ['right-click'] },
  { label: 'Focus, Planning', keys: ['F', 'P'] },
  { label: 'Canvas or list', keys: ['L'] },
  { label: 'Section tool, or a section around the selection', keys: ['⇧S'] },
  { label: 'Show or hide hidden things', keys: ['⇧H'] },
  { label: 'Fold or open the sidebars', keys: ['S'] },
  { label: 'Hand the sticky to Jody', keys: ['J'] },
  { label: 'Settings', keys: [','] },
];

export interface ShortcutsModalProps {
  /** Shown while true. */
  open: boolean;
  /** Called by the close button, Escape and a backdrop click. */
  onClose: () => void;
  /** The rows. Default: {@link DEFAULT_SHORTCUTS}. */
  shortcuts?: ReadonlyArray<ShortcutRow>;
  /** Small print under the list. */
  note?: ReactNode;
  /** Visible strings. */
  labels?: { title?: string; close?: string };
}

const DEFAULT_NOTE =
  'Shortcuts work once the page has focus. Chrome puts the cursor in the address bar on a new tab, so click the board first.';

/** The keyboard shortcuts dialog: one row per action with its key caps. A bottom sheet on phones. */
export function ShortcutsModal({
  open,
  onClose,
  shortcuts = DEFAULT_SHORTCUTS,
  note = DEFAULT_NOTE,
  labels,
}: ShortcutsModalProps) {
  const title = labels?.title ?? 'Keyboard shortcuts';
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      labels={{ close: labels?.close ?? 'Close' }}
      data-jk="shortcuts-modal"
    >
      <ul className="m-0 list-none divide-y divide-line-2 p-0">
        {shortcuts.map((s) => (
          <li key={s.label} className="flex min-h-9 items-center justify-between gap-3 py-1">
            <span className="text-[13.5px] text-ink-2">{s.label}</span>
            <span className="flex shrink-0 items-center gap-1">
              {s.keys.map((k, i) =>
                typeof k === 'string' ? (
                  <kbd key={`${k}-${i}`} className="kbd">
                    {k}
                  </kbd>
                ) : (
                  <span key={`${k.text}-${i}`} className="text-[12px] text-mute">
                    + {k.text}
                  </span>
                ),
              )}
            </span>
          </li>
        ))}
      </ul>
      {note && <p className="mb-0 mt-3 text-[12px] leading-relaxed text-mute">{note}</p>}
    </Modal>
  );
}
