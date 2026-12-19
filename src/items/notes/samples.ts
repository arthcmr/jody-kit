// Seeded sample data for the notes widgets, so a board (the master board, the playground) can seed them.
// src/ may not import fixtures/ (BUILD_GUIDE rule 6): pass `fixtures` stickyTexts as `texts` to draw from them;
// the default pool below is synthetic and in the same voice.
import type { Item } from '../../board/core/types';
import { MAIN, SMALL, stackSlot } from '../../board/core/layout/stack';
import type { StickerItem, StickyItem, StrokeItem, TextItemModel } from './types';

const POOL = [
  'Call the printer before noon',
  'Idea: weekly digest instead of daily',
  'Pricing page needs a clearer headline',
  'Follow up on the venue quote',
  'Read the research draft tonight',
  'Try the shorter onboarding on Monday',
  'Questions for the vendor call',
  'Rename the project folder',
];
const STEPS = ['Draft the agenda', 'Book the room', 'Send the invites', 'Share the notes', 'Collect feedback'];
const COLORS = ['butter', 'pink', 'mint', 'sky', 'lavender', 'peach'];

/** Options of the sample factories. */
export interface SampleOptions {
  /** Texts to draw from (for example `stickyTexts()` from jody-kit/fixtures). */
  texts?: readonly string[];
  /** Top-left of the sample, world units (0, 0). */
  at?: { x: number; y: number };
}

/** Small deterministic RNG (mulberry32 over a string hash). */
export function seededRng(seed: number | string): () => number {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
const sid = (seed: number | string, k: string) => `s-${String(seed).replace(/[^\w-]/g, '')}-${k}`;

/**
 * A sticky with three sub-notes (one done), a plain wide sticky and a small one. Ids are derived from the seed, so
 * two samples with different seeds can share a board.
 */
export function stickySample(seed: number | string = 1, o: SampleOptions = {}): StickyItem[] {
  const r = seededRng(`sticky:${seed}`);
  const texts = o.texts?.length ? o.texts : POOL;
  const at = o.at ?? { x: 0, y: 0 };
  const color = pick(r, COLORS);
  const parent: StickyItem = {
    id: sid(seed, 'task'),
    type: 'sticky',
    x: at.x,
    y: at.y,
    ...MAIN,
    by: 'you',
    data: { text: pick(r, texts), color, colorSet: true },
  };
  const steps: StickyItem[] = [0, 1, 2].map((i) => ({
    id: sid(seed, `step${i}`),
    type: 'sticky',
    ...stackSlot(parent, i),
    parent: { id: parent.id, order: i },
    by: 'you',
    data: {
      text: STEPS[(i + Math.floor(r() * 2)) % STEPS.length],
      size: 'small',
      color,
      colorSet: true,
      done: i === 0,
    },
  }));
  const plain: StickyItem = {
    id: sid(seed, 'note'),
    type: 'sticky',
    x: at.x + 220,
    y: at.y,
    w: 224,
    h: 157,
    by: 'jody',
    data: { text: pick(r, texts) },
  };
  const small: StickyItem = {
    id: sid(seed, 'small'),
    type: 'sticky',
    x: at.x + 220,
    y: at.y + 190,
    ...SMALL,
    by: 'you',
    data: { text: pick(r, texts), size: 'small' },
  };
  return [parent, ...steps, plain, small];
}

/** A line of free text. */
export function textSample(seed: number | string = 1, o: SampleOptions = {}): TextItemModel[] {
  const r = seededRng(`text:${seed}`);
  const at = o.at ?? { x: 0, y: 0 };
  return [
    {
      id: sid(seed, 'text'),
      type: 'text',
      x: at.x,
      y: at.y,
      w: 260,
      h: 32,
      by: 'you',
      data: { text: pick(r, o.texts?.length ? o.texts : POOL) },
    },
  ];
}

/** A wavy pen stroke. */
export function strokeSample(seed: number | string = 1, o: SampleOptions = {}): StrokeItem[] {
  const r = seededRng(`stroke:${seed}`);
  const at = o.at ?? { x: 0, y: 0 };
  const amp = 10 + r() * 14;
  const points = Array.from({ length: 13 }, (_, i) => [i * 15, 30 + Math.sin(i / 1.6) * amp] as const);
  return [
    { id: sid(seed, 'stroke'), type: 'stroke', x: at.x, y: at.y, w: 180, h: 60, by: 'you', data: { points, width: 3 } },
  ];
}

/** A sticker pinned to `parent` (top-right corner), with a note. */
export function stickerSample(seed: number | string, parent: Item): StickerItem[] {
  const r = seededRng(`sticker:${seed}`);
  const kind = pick(r, ['thumbs', 'star', 'heart', 'eyes', 'flame', 'clock', 'check']);
  const dx = parent.w - 18;
  const dy = -12;
  return [
    {
      id: sid(seed, 'sticker'),
      type: 'sticker',
      x: parent.x + dx,
      y: parent.y + dy,
      w: 30,
      h: 30,
      rot: Math.round((r() - 0.5) * 24),
      parent: { id: parent.id },
      by: 'you',
      data: { kind, dx, dy, note: 'Nice one', noteMode: 'hover' },
    },
  ];
}
