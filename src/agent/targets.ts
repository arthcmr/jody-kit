// Pure helpers for driving the agent cursor from data changes (ported from jody-app newtab/jody/player.js).
import type { Vec } from './cursorEngine';

/** The slice of a board record the helpers read. Extra fields are ignored. */
export interface AgentRecord {
  id?: string;
  type?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  /** For stickers: the id of the item the sticker sits on. */
  parent?: string;
  dx?: number;
  dy?: number;
  /** Who wrote the record. `'jody'` makes the cursor move. */
  by?: string;
  /** When the record was created, ms since epoch. */
  born?: number;
  /** When the record was last moved, ms since epoch. */
  anim?: number;
}

/** What a data change looked like: the kind, and the record it touched. */
export interface AgentChange {
  kind?: string;
  record?: AgentRecord | null;
  isNew?: boolean;
  previous?: AgentRecord | null;
}

/** How long a change counts as fresh, in ms. */
export const FRESH_MS = 6000;

const isFresh = (rec: AgentRecord | null | undefined, now: number): boolean =>
  !!rec && [rec.born, rec.anim].some((t) => typeof t === 'number' && now - t < FRESH_MS && t - now < 2000);

/** The world point to visit for a record: a sticker sits on its parent, a widget is visited near its title, anything else at its center. */
export function targetPoint(
  rec: AgentRecord | null | undefined,
  items: Record<string, AgentRecord | undefined>,
): Vec | null {
  if (!rec) return null;
  if (rec.type === 'sticker') {
    const p = rec.parent ? items[rec.parent] : undefined;
    return p ? { x: (p.x ?? 0) + (rec.dx || 0) + 15, y: (p.y ?? 0) + (rec.dy || 0) + 15 } : null;
  }
  return {
    x: (rec.x ?? 0) + (rec.w || 0) * 0.5,
    y: (rec.y ?? 0) + (rec.h || 0) * (rec.type === 'widget' ? 0.12 : 0.5),
  };
}

/** Should this change make the agent's cursor move? True for fresh puts and patches written by `by: 'jody'`. */
export function shouldPlay(result: AgentChange | null | undefined, now: number = Date.now(), agent = 'jody'): boolean {
  if (!result || (result.kind !== 'put' && result.kind !== 'patch')) return false;
  const rec = result.record;
  return rec?.by === agent && isFresh(rec, now);
}
