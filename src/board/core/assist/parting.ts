// Neighbours parting to make room for an insert between linked cards. jody-app lab/parting.js wrote CSS `translate` on
// DOM wrappers (and the 220 ms transition lived in CSS); the core only computes the offsets, the React layer applies
// and animates them (settings.part, 220 ms).
import type { Axis, Box, Item } from '../types';
import { JOIN_GAP } from '../glue/constants';
import { boxOf, type FoldOpts } from '../glue/box';
import type { JoinPreview } from '../glue/join';

/** A translate offset, world units. */
export interface Offset {
  dx: number;
  dy: number;
}

/**
 * Offsets for the cards of an ordered group when a slot of `slotSize` (along the axis) opens before `insertIndex`:
 * every card from that index on slides by the slot plus one gap; the ones before stay (the group's first card is the
 * anchor, as in glue.js `joinPatches`). Cards that do not move are left out.
 */
export function partingOffsets(
  members: readonly Pick<Item, 'id'>[],
  insertIndex: number,
  slotSize: number,
  axis: Axis,
  gap = JOIN_GAP,
): Record<string, Offset> {
  const out: Record<string, Offset> = {};
  const d = slotSize + gap;
  if (!d) return out;
  for (let i = Math.max(0, insertIndex); i < members.length; i++)
    out[members[i].id] = axis === 'row' ? { dx: d, dy: 0 } : { dx: 0, dy: d };
  return out;
}

/** The boxes the parted cards show (their box moved by the preview's offsets). */
export function partedBoxes(
  pv: Pick<JoinPreview, 'others'> | null,
  items: readonly Item[],
  o: FoldOpts = {},
): Record<string, Box> {
  const out: Record<string, Box> = {};
  if (!pv) return out;
  for (const id in pv.others) {
    const it = items.find((m) => m.id === id);
    if (!it) continue;
    const b = boxOf(it, o);
    out[id] = { ...b, x: b.x + pv.others[id].dx, y: b.y + pv.others[id].dy };
  }
  return out;
}
