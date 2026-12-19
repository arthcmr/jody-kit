// Operations the notes unit writes, built on the core stack layout (board/core/layout/stack.ts). Pure.
import type { Item, Op } from '../../board/core/types';
import {
  MAIN,
  SMALL,
  STEP,
  STEP_MIN_W,
  addStepOps,
  stackLayoutOps,
  stackOutOps,
  stackSlot,
  stickyHolds,
} from '../../board/core/layout/stack';
import type { NoteApiExtras, StickyData, StickyItem } from './types';

/** A fresh id for a new item. */
export const noteId = (prefix = 'itm'): string =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Sub-notes among a parent's children (stickers pinned to the card are children too, but not steps). */
export const stepsIn = (children: readonly Item[]): Item[] =>
  children.filter((c) => c.type !== 'sticker').sort((a, b) => (a.parent?.order ?? 0) - (b.parent?.order ?? 0));

/** A new sub-note item for `parent` (steps.js addStep): small, the parent's color, by you. Placed by addStepOps. */
export function makeStep(parent: Item, id: string, data: Record<string, unknown> = {}): StickyItem {
  const p = parent.data as StickyData;
  return {
    id,
    type: 'sticky',
    x: 0,
    y: 0,
    w: SMALL.w,
    h: SMALL.h,
    rot: 0,
    by: 'you',
    born: Date.now(),
    data: {
      text: '',
      size: 'small',
      ...(p.color ? { color: p.color } : {}),
      ...(p.colorSet ? { colorSet: true } : {}),
      ...data,
    },
  };
}

/** Can this sticky hold sub-notes (a main sticky that is not a step and not Jody's task card)? */
export const canHoldSteps = (item: Item): boolean => stickyHolds(item);

/** "+ Step" on a parent: a new sub-note at the end (or at `index`). The new item is the first op. */
export function addSubNoteOps(parent: Item, children: readonly Item[], id = noteId(), index?: number): Op[] {
  return addStepOps(
    parent,
    stepsIn(children),
    (_t, data) => makeStep(parent, id, data),
    index === undefined ? {} : { index },
  );
}

/**
 * The parent box as far as a sub-note can tell from its own box (stackSlot backwards), for boards that do not pass
 * `parentItem`. Width is exact unless the column hit its 80 px minimum.
 */
export function parentFromStep(step: Item): Item {
  const order = step.parent?.order ?? 0;
  const w = step.w <= STEP_MIN_W ? MAIN.w : step.w + STEP.indent;
  return {
    id: step.parent?.id ?? '',
    type: 'sticky',
    x: step.x - STEP.indent,
    y: step.y - STEP.top - order * (STEP.h + STEP.gap),
    w,
    h: 0,
    data: {},
  };
}

const ctxOf = (step: Item, x: NoteApiExtras) => {
  const parent = x.parentItem ?? parentFromStep(step);
  const sibs = stepsIn(x.siblings ?? [step]);
  return { parent, sibs: sibs.some((s) => s.id === step.id) ? sibs : [...sibs, step] };
};

/** Enter in a sub-note: the next one right after it (D-70). The new item is the first op. */
export function nextSubNoteOps(step: Item, extras: NoteApiExtras = {}, id = extras.newId?.() ?? noteId()): Op[] {
  if (!extras.siblings) {
    // no column to re-lay: only the new step, in the next slot (the board's stack re-layout moves the rest)
    const at = (step.parent?.order ?? 0) + 1;
    const p = extras.parentItem ?? parentFromStep(step);
    const item = makeStep(extras.parentItem ?? step, id);
    return [{ op: 'add', item: { ...item, ...stackSlot(p, at), parent: { id: p.id, order: at } } }];
  }
  const { parent, sibs } = ctxOf(step, extras);
  const i = sibs.findIndex((s) => s.id === step.id);
  return addStepOps(parent, sibs, (_t, data) => makeStep(extras.parentItem ?? step, id, data), {
    index: i + 1,
    type: step.type,
  });
}

/** Backspace in an empty sub-note: remove it and close the gap in the column. */
export function removeSubNoteOps(step: Item, extras: NoteApiExtras = {}): Op[] {
  const out: Op[] = [{ op: 'remove', id: step.id }];
  if (!extras.parentItem || !extras.siblings) return out;
  const rest = stepsIn(extras.siblings).filter((s) => s.id !== step.id);
  return [...out, ...stackLayoutOps(extras.parentItem, rest)];
}

/** The sub-note before this one (where the editor goes after Backspace), if any. */
export function previousSubNote(step: Item, siblings: readonly Item[] | undefined): Item | undefined {
  if (!siblings) return undefined;
  const s = stepsIn(siblings);
  const i = s.findIndex((x) => x.id === step.id);
  return i > 0 ? s[i - 1] : undefined;
}

/** "Take out": a sub-note leaves its parent and becomes a card of its own; the column closes up. */
export function takeOutOps(step: Item, extras: NoteApiExtras = {}): Op[] {
  if (!extras.parentItem) return [{ op: 'patch', id: step.id, set: { parent: undefined } }];
  const sibs = stepsIn(extras.siblings ?? []);
  return stackOutOps(extras.parentItem, step, { childrenOf: () => sibs });
}

/** Main or Small (steps.js setSize): the two fixed sizes; a small card does not rotate. A task with steps stays Main. */
export function setSizeOps(item: Item, size: 'main' | 'small', hasSteps: boolean): Op[] {
  if (item.parent) return [];
  if (size === 'small' && hasSteps) return [];
  const b = size === 'small' ? SMALL : MAIN;
  return [
    {
      op: 'patch',
      id: item.id,
      set: { w: b.w, h: b.h, rot: size === 'small' ? 0 : (item.rot ?? 0) },
      data: { size: size === 'small' ? 'small' : null },
    },
  ];
}

/** What a key press in a sub-note's editor does. */
export type SubNoteKey = 'next' | 'remove' | null;

/** Enter (no Shift) with text: next; Backspace in an empty editor: remove; anything else: nothing. */
export function subNoteKey(key: string, shift: boolean, value: string): SubNoteKey {
  if (key === 'Enter' && !shift) return value.trim() ? 'next' : null;
  if (key === 'Backspace' && value === '') return 'remove';
  return null;
}

/** A toggled format flag (bold, strike, bullets). */
export const toggleFormat = (d: StickyData, k: 'bold' | 'strike' | 'list'): Partial<StickyData> => ({ [k]: !d[k] });
