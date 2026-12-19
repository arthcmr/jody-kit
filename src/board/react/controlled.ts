// The controlled form of the board (`items` + `order` + `onChange`): a BoardStore that reads the props and hands every
// transaction to `onChange` without applying it. The app applies it and passes the next props back.
import type { BoardStore, Item, Txn } from '../core/types';
import { createBoardStore, type MemoryBoardStore } from '../core/model';

export interface ControlledStore extends BoardStore {
  /** Take the next props (no-op when they are the same objects). */
  sync(items: readonly Item[] | Readonly<Record<string, Item>>, order?: readonly string[]): void;
  setOnChange(fn: ((txn: Txn) => void) | undefined): void;
}

const listOf = (items: readonly Item[] | Readonly<Record<string, Item>>): Item[] =>
  Array.isArray(items) ? [...items] : Object.values(items);

/** A store over controlled props. `onChange` receives every transaction; nothing is applied here. */
export function createControlledStore(
  items: readonly Item[] | Readonly<Record<string, Item>>,
  order?: readonly string[],
  onChange?: (txn: Txn) => void,
): ControlledStore {
  const inner: MemoryBoardStore = createBoardStore(
    { items: listOf(items), order: order ? [...order] : undefined },
    { history: 0 },
  );
  let lastItems = items;
  let lastOrder = order;
  let handler = onChange;
  return {
    getItem: inner.getItem,
    getOrder: inner.getOrder,
    subscribe: inner.subscribe,
    subscribeItem: inner.subscribeItem,
    apply(txn) {
      handler?.(txn);
    },
    sync(next, nextOrder) {
      if (next === lastItems && nextOrder === lastOrder) return;
      lastItems = next;
      lastOrder = nextOrder;
      inner.replace({ items: listOf(next), order: nextOrder });
    },
    setOnChange(fn) {
      handler = fn;
    },
  };
}
