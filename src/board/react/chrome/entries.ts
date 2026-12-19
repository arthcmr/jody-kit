// The board's menu entries, generated from capabilities: the runtime's own list (`menuFor`: bring to front, duplicate,
// link and unlink, dock, fold, section, each widget's entries, the app's, delete) plus Copy and Lock, which the chrome
// adds. Pure apart from the runtime it reads.
import type { Item, MenuEntry, Op } from '../../core/types';
import type { BoardRuntime } from '../runtime';
import { hintFor, type KeyBinding } from '../keymap';
import type { ChromeLabels } from './labels';

export interface MenuInput {
  rt: BoardRuntime;
  ids: readonly string[];
  labels: ChromeLabels;
  keymap: readonly KeyBinding[];
  readOnly: boolean;
  /** Write one undoable transaction (the board's user commit). */
  commit(ops: Op[], label: string): void;
}

const itemsOf = (rt: BoardRuntime, ids: readonly string[]): Item[] =>
  ids.map((id) => rt.store.getItem(id)).filter((it): it is Item => !!it);

/** Lock or unlock: one transaction for all of `ids`. */
export function lockOps(items: readonly Item[], on: boolean): Op[] {
  return items.map((it) => ({ op: 'patch', id: it.id, set: { locked: on ? true : undefined } }));
}

/** Context menu entries for `ids`: the runtime's capability-driven list plus Copy and Lock. */
export function boardMenuEntries({ rt, ids, labels: L, keymap, readOnly, commit }: MenuInput): MenuEntry[] {
  const list = itemsOf(rt, ids);
  if (!list.length) return [];
  const base = rt.menuFor(ids);
  const copy: MenuEntry = {
    id: 'copy',
    label: L.copy,
    shortcut: hintFor('copy', keymap),
    group: 'arrange',
    run: () => {
      const sel = rt.getState().selection;
      if (sel.length !== ids.length || ids.some((id) => !sel.includes(id))) rt.select(ids);
      rt.copy();
    },
  };
  const out: MenuEntry[] = [];
  const at = base.findIndex((e) => e.id === 'duplicate');
  // copy sits next to duplicate (or first when the board is read-only)
  if (at < 0) out.push(copy, ...base);
  else out.push(...base.slice(0, at + 1), copy, ...base.slice(at + 1));
  if (!readOnly) {
    const locked = list.every((it) => it.locked);
    const lock: MenuEntry = {
      id: 'lock',
      label: locked ? L.unlock : L.lock,
      group: 'arrange',
      checked: locked,
      run: () => commit(lockOps(list, !locked), locked ? L.unlock : L.lock),
    };
    const after = out.findIndex((e) => e.id === 'copy');
    out.splice(after + 1, 0, lock);
  }
  return out;
}

/** The menu heading: the widget's title for one item, "3 selected" for several. */
export function menuHeading(rt: BoardRuntime, ids: readonly string[], labels: ChromeLabels): string {
  const list = itemsOf(rt, ids);
  if (list.length === 1) return rt.defOf(list[0]!.type)?.title ?? labels.item;
  return labels.selected(list.length);
}

/** Entries with a divider wherever the group changes (null marks a divider). */
export function withDividers(entries: readonly MenuEntry[]): (MenuEntry | null)[] {
  const out: (MenuEntry | null)[] = [];
  let last: string | undefined;
  entries.forEach((e, i) => {
    if (i > 0 && (e.group ?? '') !== (last ?? '')) out.push(null);
    out.push(e);
    last = e.group;
  });
  return out;
}
