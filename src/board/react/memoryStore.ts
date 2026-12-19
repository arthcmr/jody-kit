// An in-memory BoardStore for stories, playgrounds and tests: the core store (60-step undo) with a friendlier input.
import type { Item } from '../core/types';
import { createBoardStore, type MemoryBoardStore } from '../core/model';

export type { MemoryBoardStore };

/** A store over a list (or a map) of items. `order` defaults to the list order; `history` to 60 undo steps. */
export function createMemoryStore(
  items: readonly Item[] | Readonly<Record<string, Item>> = [],
  opts: { order?: readonly string[]; history?: number } = {},
): MemoryBoardStore {
  const list = Array.isArray(items) ? [...items] : Object.values(items);
  return createBoardStore({ items: list, order: opts.order ? [...opts.order] : undefined }, { history: opts.history });
}
