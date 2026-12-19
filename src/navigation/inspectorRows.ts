import type { ReactNode } from 'react';
import type { Item } from '../board/core/types';

/** One label and value line of the inspector. */
export interface InspectorRow {
  /** Left column. */
  label: string;
  /** Right column. Rows with an empty value are not drawn. */
  value: ReactNode;
}

/** Text for the rows `itemRows` builds. */
export interface ItemRowLabels {
  madeBy: string;
  added: string;
  size: string;
  locked: string;
  you: string;
  jody: string;
  yes: string;
  justNow: string;
  minutesAgo: (m: number) => string;
  hoursAgo: (h: number) => string;
}

export const DEFAULT_ITEM_ROW_LABELS: ItemRowLabels = {
  madeBy: 'Made by',
  added: 'Added',
  size: 'Size',
  locked: 'Locked',
  you: 'You',
  jody: 'Jody',
  yes: 'Yes',
  justNow: 'Just now',
  minutesAgo: (m) => `${m} min ago`,
  hoursAgo: (h) => `${h} h ago`,
};

/** "Just now", "12 min ago", "3 h ago", then a short date. Empty for a missing time. */
export function agoLabel(
  at: number | undefined,
  now: number,
  L: Pick<ItemRowLabels, 'justNow' | 'minutesAgo' | 'hoursAgo'> = DEFAULT_ITEM_ROW_LABELS,
): string {
  if (!at) return '';
  const m = Math.round((now - at) / 60000);
  if (m < 1) return L.justNow;
  if (m < 60) return L.minutesAgo(m);
  const h = Math.round(m / 60);
  if (h < 24) return L.hoursAgo(h);
  return new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

/** The rows every board item has: who made it, when, its size, and whether it is locked. Types add their own through `Inspector`'s `rows`. */
export function itemRows(item: Item, opts: { now?: number; labels?: Partial<ItemRowLabels> } = {}): InspectorRow[] {
  const L = { ...DEFAULT_ITEM_ROW_LABELS, ...opts.labels };
  const now = opts.now ?? Date.now();
  const by = item.by === 'jody' ? L.jody : item.by && item.by !== 'you' ? item.by : L.you;
  return [
    { label: L.madeBy, value: by },
    { label: L.added, value: agoLabel(item.born, now, L) },
    { label: L.size, value: `${Math.round(item.w)} × ${Math.round(item.h)}` },
    { label: L.locked, value: item.locked ? L.yes : '' },
  ];
}
