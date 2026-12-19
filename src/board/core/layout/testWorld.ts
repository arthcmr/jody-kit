/**
 * A tiny in-memory board for the unit tests of drop/, nest/, layout/ and edges/: items, a DropCtx builder and an op
 * applier. Test support only (not exported from the folder index).
 */
import type { DropCtx, InteractionSettings, Item, Op } from '../types';
import { byOrder } from './rect';

export const SETTINGS = {
  profile: 'unified',
  grid: 8,
  nestMargin: 12,
  maxNestDepth: 1,
  look: {},
  enable: {},
  enableByType: {},
} as unknown as InteractionSettings;

export function mk(
  id: string,
  type: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<Item> = {},
): Item {
  return { id, type, x, y, w, h, data: {}, ...extra };
}

const CONTAINERS = ['frame', 'linkset', 'area', 'archive', 'calendar', 'matrix'];
export const kindsOf = (i: Item): string[] =>
  CONTAINERS.includes(i.type)
    ? ['zone']
    : i.type === 'link'
      ? ['card', 'link']
      : i.type === 'media'
        ? ['card', 'file']
        : ['card', i.type];

export class World {
  items = new Map<string, Item>();
  settings: InteractionSettings;

  constructor(list: Item[] = [], settings: Partial<InteractionSettings> = {}) {
    for (const i of list) this.items.set(i.id, i);
    this.settings = { ...SETTINGS, ...settings };
  }

  get = (id: string): Item => {
    const it = this.items.get(id);
    if (!it) throw new Error(`no item ${id}`);
    return it;
  };
  getItem = (id: string): Item | undefined => this.items.get(id);
  childrenOf = (id: string): Item[] => [...this.items.values()].filter((o) => o.parent?.id === id).sort(byOrder);
  all = (): Item[] => [...this.items.values()];

  ctx(target: Item | string): DropCtx {
    const t = typeof target === 'string' ? this.get(target) : target;
    return {
      target: t,
      getItem: this.getItem,
      childrenOf: this.childrenOf,
      kindsOf,
      camera: { x: 0, y: 0, z: 1 },
      settings: this.settings,
    };
  }
  ctxFor = (t: Item): DropCtx => this.ctx(t);

  apply(ops: Op[]): this {
    for (const o of ops) {
      if (o.op === 'add') this.items.set(o.item.id, o.item);
      else if (o.op === 'remove') this.items.delete(o.id);
      else if (o.op === 'patch') {
        const cur = this.items.get(o.id);
        if (!cur) throw new Error(`patch of missing ${o.id}`);
        const next: Item = { ...cur, ...o.set, data: { ...cur.data, ...(o.data || {}) } };
        for (const k of Object.keys(o.set) as Array<keyof Item>)
          if (o.set[k as keyof typeof o.set] === undefined) delete next[k];
        this.items.set(o.id, next);
      }
    }
    return this;
  }

  /** Moves an item (what the gesture preview did before the drop). */
  moved(id: string, x: number, y: number): Item {
    return { ...this.get(id), x, y };
  }
}

/** True when no two boxes overlap. */
export function noOverlap(boxes: Array<{ x: number; y: number; w: number; h: number }>): boolean {
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) return false;
    }
  return true;
}

/** Orders of children (per slot) are 0..n-1. */
export function dense(children: Item[]): boolean {
  const by = new Map<unknown, number[]>();
  for (const c of children) by.set(c.parent?.slot, [...(by.get(c.parent?.slot) || []), c.parent?.order ?? -1]);
  for (const [, l] of by) {
    const s = l.slice().sort((a, b) => a - b);
    if (!s.every((v, i) => v === i)) return false;
  }
  return true;
}

/** A small seeded random (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
