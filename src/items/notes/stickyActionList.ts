// Which hover actions a sticky offers, by quadrant (port of items/stickyActionList.js, FEATURES §11). Pure.
// `q` is the quadrant or zone on the Planning canvas ('inbox', 'jody', ...), or null on the Focus board. With the
// `plan.zones` flag on (the default, D-31) plan cards do not get Ask Jody: you drag them to "Jody, figure it out".

/** A hover action key. */
export type StickyActionKey =
  'undo' | 'done' | 'open' | 'delegate' | 'block' | 'ask' | 'archive' | 'progress' | 'focus';

/** One hover action. */
export interface StickyAction {
  key: StickyActionKey;
  label: string;
  /** Accessible name when the label is a glyph. */
  aria?: string;
  /** The main action of the card (bold). */
  main?: boolean;
}

/** Planning quadrant or zone. */
export type StickyQuadrant = 'now' | 'inbox' | 'delegate' | 'later' | 'eliminate' | 'jody' | null | undefined;

/** Labels of the actions, English defaults. */
export const STICKY_ACTION_LABELS: Record<StickyActionKey, string> & { doneAria: string } = {
  undo: 'Undo',
  done: '✓',
  doneAria: 'Mark done',
  open: 'Open task',
  delegate: 'Delegate',
  block: 'Block time',
  ask: 'Ask Jody',
  archive: 'Archive',
  progress: 'See progress',
  focus: 'Focus',
};

export interface StickyActionsOptions {
  /** jody-app flag `plan.zones` (default true). */
  planZones?: boolean;
  labels?: Partial<typeof STICKY_ACTION_LABELS>;
}

/** The actions a sticky offers in a quadrant. */
export function stickyActions(
  it: { faded?: boolean; task?: unknown },
  q: StickyQuadrant | string = null,
  opts: StickyActionsOptions = {},
): StickyAction[] {
  const L = { ...STICKY_ACTION_LABELS, ...opts.labels };
  if (it.faded) return [{ key: 'undo', label: L.undo }];
  const done: StickyAction = { key: 'done', label: L.done, aria: L.doneAria };
  if (it.task) return [done, { key: 'open', label: L.open, main: true }];
  if (q === 'delegate') return [done, { key: 'delegate', label: L.delegate, main: true }];
  const ask: StickyAction[] = (opts.planZones ?? true) ? [] : [{ key: 'ask', label: L.ask }];
  if (q === 'later') return [done, { key: 'block', label: L.block, main: true }, ...ask];
  if (q === 'eliminate') return [done, { key: 'archive', label: L.archive, main: true }];
  if (q === 'jody') return [done, { key: 'progress', label: L.progress, main: true }];
  if (q === 'now' || q === 'inbox') return [done, { key: 'focus', label: L.focus, main: true }, ...ask];
  return [done, { key: 'focus', label: L.focus, main: true }, { key: 'ask', label: L.ask }];
}
