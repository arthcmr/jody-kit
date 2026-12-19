// The in-memory reference store (docs/04 section 5.1): a complete BoardStore with per-item subscriptions and undo.
// Ported from jody-app store/board.js, with its snapshot history replaced by transactions: every change is a Txn, the
// store keeps the inverse ops, and a gesture is one 'step' followed by 'merge's (what checkpoint() plus record:false
// did). Persistence is the app's: plug it into `onTxn`. Pure TypeScript, no timers.

import type { BoardStore, Item, Op, Txn } from '../types';

export interface BoardState {
  items: Readonly<Record<string, Item>>;
  /** Z-order, bottom first. */
  order: readonly string[];
}

const eq = (a: unknown, b: unknown) =>
  Object.is(a, b) ||
  (typeof a === 'object' &&
    a !== null &&
    typeof b === 'object' &&
    b !== null &&
    JSON.stringify(a) === JSON.stringify(b));

/** Fields that differ between two records; removed fields come back as undefined. Null when nothing changed. */
export function diffFields<T extends object>(prev: T, next: T): Partial<T> | null {
  const out: Record<string, unknown> = {};
  let any = false;
  const p = prev as Record<string, unknown>;
  const n = next as Record<string, unknown>;
  for (const k of new Set([...Object.keys(p), ...Object.keys(n)])) {
    if (!eq(p[k], n[k])) {
      out[k] = n[k];
      any = true;
    }
  }
  return any ? (out as Partial<T>) : null;
}

/** Sets keys on a copy of `rec`; an undefined value deletes the key. Returns `rec` when nothing changes. */
function setFields<T extends object>(rec: T, set: Record<string, unknown>): T {
  let out: Record<string, unknown> | null = null;
  const r = rec as Record<string, unknown>;
  for (const [k, v] of Object.entries(set)) {
    const has = k in r;
    if (v === undefined ? !has : has && eq(r[k], v)) continue;
    out = out || { ...r };
    if (v === undefined) delete out[k];
    else out[k] = v;
  }
  return (out as T) || rec;
}

const prevOf = (rec: Record<string, unknown>, keys: string[]) =>
  Object.fromEntries(keys.map((k) => [k, k in rec ? rec[k] : undefined]));

export interface ApplyResult {
  state: BoardState;
  /** Ops that undo this application, in the order to apply them. */
  inverse: Op[];
  /** Ids whose item record changed (added, patched or removed). */
  changed: string[];
}

/** Applies ops to a state. Pure: returns new objects only for what changed. Ops on missing ids are skipped. */
export function applyOpsWithInverse(state: BoardState, ops: readonly Op[]): ApplyResult {
  let items = state.items as Record<string, Item>;
  let order = state.order as string[];
  let itemsCopied = false;
  let orderCopied = false;
  const inverse: Op[] = [];
  const changed = new Set<string>();
  const writeItems = () => {
    if (!itemsCopied) {
      items = { ...items };
      itemsCopied = true;
    }
    return items;
  };
  const writeOrder = () => {
    if (!orderCopied) {
      order = [...order];
      orderCopied = true;
    }
    return order;
  };

  for (const op of ops) {
    switch (op.op) {
      case 'patch': {
        const cur = items[op.id];
        if (!cur) break;
        const set = (op.set || {}) as Record<string, unknown>;
        let next = setFields(cur, set);
        const dataSet = op.data;
        if (dataSet) {
          const base = cur.data || {};
          const d = setFields(base, dataSet);
          if (d !== base) next = { ...next, data: d };
        }
        if (next === cur) break;
        const inv: Op = {
          op: 'patch',
          id: op.id,
          set: prevOf(cur as unknown as Record<string, unknown>, Object.keys(set)) as Partial<
            Omit<Item, 'id' | 'data'>
          >,
          ...(dataSet ? { data: prevOf(cur.data || {}, Object.keys(dataSet)) } : {}),
        };
        inverse.unshift(inv);
        writeItems()[op.id] = next;
        changed.add(op.id);
        break;
      }
      case 'add': {
        const it = op.item;
        const had = items[it.id];
        const at = order.indexOf(it.id);
        writeItems()[it.id] = it;
        changed.add(it.id);
        if (had) {
          inverse.unshift({ op: 'add', item: had, index: at < 0 ? undefined : at });
          if (op.index !== undefined && at >= 0) {
            const o = writeOrder();
            o.splice(at, 1);
            o.splice(Math.max(0, Math.min(op.index, o.length)), 0, it.id);
          } else if (at < 0) writeOrder().push(it.id);
        } else {
          inverse.unshift({ op: 'remove', id: it.id });
          const o = writeOrder();
          if (at >= 0) o.splice(at, 1);
          if (op.index === undefined) o.push(it.id);
          else o.splice(Math.max(0, Math.min(op.index, o.length)), 0, it.id);
        }
        break;
      }
      case 'remove': {
        const cur = items[op.id];
        if (!cur) break;
        const at = order.indexOf(op.id);
        inverse.unshift({ op: 'add', item: cur, index: at < 0 ? undefined : at });
        delete writeItems()[op.id];
        if (at >= 0) writeOrder().splice(at, 1);
        changed.add(op.id);
        break;
      }
      case 'reorder': {
        const prev = order;
        const want = op.ids.filter((id, i) => id in items && op.ids.indexOf(id) === i);
        const set = new Set(want);
        const rest = prev.filter((id) => !set.has(id));
        const to = op.to || 'replace';
        const next = to === 'bottom' ? [...want, ...rest] : to === 'top' ? [...rest, ...want] : [...want, ...rest];
        if (next.length === prev.length && next.every((id, i) => id === prev[i])) break;
        inverse.unshift({ op: 'reorder', ids: [...prev], to: 'replace' });
        order = next;
        orderCopied = true;
        break;
      }
    }
  }
  const same = items === state.items && order === state.order;
  return { state: same ? state : { items, order }, inverse, changed: [...changed] };
}

/** Applies ops to a state (pure). */
export const applyOps = (state: BoardState, ops: readonly Op[]): BoardState => applyOpsWithInverse(state, ops).state;

/** The transaction that undoes `txn` when applied to the state `txn` produced from `before`. */
export function invertTxn(before: BoardState, txn: Txn): Txn {
  return { ...txn, ops: applyOpsWithInverse(before, txn.ops).inverse };
}

export interface BoardStoreOpts {
  /** Undo steps kept (60, as jody-app). 0 turns undo off. */
  history?: number;
  /** Called after every change the store makes (apply, undo, redo), with the ops that undo it. Not for applyExternal. */
  onTxn?: (txn: Txn, inverse: Txn) => void;
}

export interface MemoryBoardStore extends BoardStore {
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  getState(): BoardState;
  /** The current state (records are immutable; safe to keep). */
  snapshot(): BoardState;
  /** Replace everything (load a board). Clears undo history. */
  replace(state: { items: Item[] | Record<string, Item>; order?: readonly string[] }): void;
  /** Changes from elsewhere (other tabs, sync, Jody): applied, not recorded, history kept. */
  applyExternal(ops: readonly Op[]): void;
  /** Label of the step undo would revert. */
  undoLabel(): string | null;
  redoLabel(): string | null;
}

interface Step {
  label: string;
  ops: Op[];
  inverse: Op[];
  source: Txn['source'];
}

function initialState(initial?: { items: Item[] | Record<string, Item>; order?: readonly string[] }): BoardState {
  const list = !initial ? [] : Array.isArray(initial.items) ? initial.items : Object.values(initial.items);
  const items: Record<string, Item> = {};
  for (const it of list) items[it.id] = it;
  const known = (initial?.order || []).filter((id, i, a) => id in items && a.indexOf(id) === i);
  const seen = new Set(known);
  const order = [...known, ...list.map((it) => it.id).filter((id) => !seen.has(id) && (seen.add(id), true))];
  return { items, order };
}

/** A complete in-memory BoardStore with undo (docs/04 section 5.1). */
export function createBoardStore(
  initial?: { items: Item[]; order?: string[] },
  opts: BoardStoreOpts = {},
): MemoryBoardStore {
  const limit = Math.max(0, opts.history ?? 60);
  let state = initialState(initial);
  let past: Step[] = [];
  let future: Step[] = [];
  const listeners = new Set<() => void>();
  const itemListeners = new Map<string, Set<() => void>>();

  const emit = (changed: Iterable<string>) => {
    for (const id of changed) itemListeners.get(id)?.forEach((l) => l());
    listeners.forEach((l) => l());
  };

  const commit = (ops: readonly Op[]): ApplyResult | null => {
    const r = applyOpsWithInverse(state, ops);
    if (r.state === state) return null;
    state = r.state;
    emit(r.changed);
    return r;
  };

  const push = (step: Step) => {
    past.push(step);
    if (past.length > limit) past.splice(0, past.length - limit);
  };

  function apply(txn: Txn) {
    const r = commit(txn.ops);
    if (!r) return;
    if (txn.undo !== 'none' && limit > 0) {
      const top = past[past.length - 1];
      if (txn.undo === 'merge' && top) {
        top.ops = [...top.ops, ...txn.ops];
        top.inverse = [...r.inverse, ...top.inverse];
      } else push({ label: txn.label, ops: [...txn.ops], inverse: r.inverse, source: txn.source });
      future = [];
    }
    opts.onTxn?.(txn, { ...txn, ops: r.inverse });
  }

  function undo() {
    const step = past.pop();
    if (!step) return;
    const r = commit(step.inverse);
    future.push({ ...step, inverse: r ? r.inverse : [] });
    if (r)
      opts.onTxn?.(
        { ops: step.inverse, label: `Undo ${step.label}`, undo: 'none', source: step.source },
        { ops: r.inverse, label: step.label, undo: 'none', source: step.source },
      );
  }

  function redo() {
    const step = future.pop();
    if (!step) return;
    const r = commit(step.ops);
    push({ ...step, inverse: r ? r.inverse : [] });
    if (r)
      opts.onTxn?.(
        { ops: step.ops, label: step.label, undo: 'none', source: step.source },
        { ops: r.inverse, label: `Undo ${step.label}`, undo: 'none', source: step.source },
      );
  }

  return {
    getItem: (id) => state.items[id],
    getOrder: () => state.order,
    getState: () => state,
    snapshot: () => state,
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    subscribeItem(id, l) {
      let s = itemListeners.get(id);
      if (!s) itemListeners.set(id, (s = new Set()));
      s.add(l);
      return () => {
        s!.delete(l);
        if (!s!.size && itemListeners.get(id) === s) itemListeners.delete(id);
      };
    },
    apply,
    undo,
    redo,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    undoLabel: () => past[past.length - 1]?.label ?? null,
    redoLabel: () => future[future.length - 1]?.label ?? null,
    replace(next) {
      const prev = state;
      state = initialState(next);
      past = [];
      future = [];
      const ids = new Set([...Object.keys(prev.items), ...Object.keys(state.items)]);
      emit([...ids].filter((id) => prev.items[id] !== state.items[id]));
    },
    applyExternal(ops) {
      commit(ops);
    },
  };
}
