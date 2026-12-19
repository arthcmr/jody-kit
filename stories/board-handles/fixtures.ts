// Synthetic boards for the handles stories.
import type { Camera, Corner, Item, Side } from 'jody-kit/board/core';
import type { SessionState } from '../../src/board/react/runtime';
import type { TileSpec } from './StoryBoard';

type State = Partial<SessionState>;

export const card = (id: string, x: number, y: number, w: number, h: number, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'card',
  x,
  y,
  w,
  h,
  data: { title: extra.type === 'sticky' ? 'Call the venue' : 'Weekly plan' },
  ...extra,
});

const mods = { shift: false, alt: false, meta: false, space: false };

/** One card, hovered on `zone`. */
export function hoverTile(
  zone: Side | Corner | 'body',
  z = 0.9,
  size: [number, number] = [200, 140],
  type = 'card',
): TileSpec {
  const [w, h] = size;
  const pad = 50;
  const cam: Camera = { x: pad, y: pad, z };
  const sw = w * z;
  const sh = h * z;
  const p = {
    x: pad + (zone.includes('w') ? -6 : zone.includes('e') ? sw + 6 : sw / 2),
    y: pad + (zone.includes('n') ? -6 : zone.includes('s') ? sh + 6 : sh / 2),
  };
  return {
    w: sw + pad * 2,
    h: sh + pad * 2,
    camera: cam,
    items: [card('a', 0, 0, w, h, { type })],
    state: { phase: 'hover', hover: { kind: 'item', id: 'a', zone }, pointer: p, modifiers: mods },
  };
}

/** A card pressed and held (`held` 0..1). */
export function heldTile(held: number, mode: 'squeeze' | 'draw', linked = false): TileSpec {
  const items = linked
    ? [
        card('a', 0, 0, 160, 120, { glue: { g: 'g', ax: 'row' } }),
        card('b', 168, 0, 160, 120, { glue: { g: 'g', ax: 'row' } }),
      ]
    : [card('a', 0, 0, 200, 140)];
  const w = linked ? 328 : 200;
  return {
    w: w * 0.9 + 100,
    h: 140 * 0.9 + 100,
    camera: { x: 50, y: 50, z: 0.9 },
    items,
    state: { phase: 'press', pressed: { kind: 'item', id: 'a', zone: 'body' }, held, modifiers: mods },
    overlay: { holdFromState: true, holdMode: mode },
  };
}

export const linkedRow = (y = 0): Item[] => [
  card('a', 0, y, 160, 120, { glue: { g: 'g', ax: 'row' } }),
  card('b', 168, y, 200, 120, { glue: { g: 'g', ax: 'row' } }),
  card('c', 376, y, 140, 120, { glue: { g: 'g', ax: 'row' } }),
];

export function selectionTile(kind: 'single' | 'multi' | 'linked' | 'rotated' | 'docked' | 'dock-stack'): TileSpec {
  const z = 0.9;
  const base = { camera: { x: 50, y: 50, z }, state: { selection: ['a'] } as State };
  switch (kind) {
    case 'single':
      return { ...base, w: 300, h: 230, items: [card('a', 0, 0, 200, 140)] };
    case 'multi':
      return {
        ...base,
        w: 460,
        h: 230,
        items: [card('a', 0, 0, 160, 140), card('b', 210, 20, 160, 100, { type: 'sticky' })],
        state: { selection: ['a', 'b'] },
      };
    case 'linked':
      return { ...base, w: 570, h: 210, items: linkedRow(), state: { selection: ['a', 'b', 'c'] } };
    case 'rotated':
      return { ...base, camera: { x: 70, y: 70, z }, w: 330, h: 270, items: [card('a', 0, 0, 200, 140, { rot: 20 })] };
    case 'docked':
      return {
        w: 300,
        h: 260,
        camera: { x: 0, y: 0, z },
        items: [card('a', 12, 12, 200, 236, { dock: { side: 'left', col: 0, row: 0, w: 200 } })],
        state: { selection: ['a'] },
      };
    case 'dock-stack':
      return {
        w: 300,
        h: 300,
        camera: { x: 0, y: 0, z },
        items: [
          card('a', 12, 12, 200, 130, { dock: { side: 'left', col: 0, row: 0, w: 200 } }),
          card('b', 12, 150, 200, 138, { dock: { side: 'left', col: 0, row: 1, w: 200 } }),
        ],
        state: { selection: ['a', 'b'] },
      };
  }
}

/** Corner sets: grey corners on hover (greyHover on) for a card of short side `size` at zoom `z`. */
export function cornerSetTile(size: number, z: number, type = 'card'): TileSpec {
  const w = type === 'sticky' ? size : Math.round(size * 1.3);
  const h = size;
  const pad = 46;
  return {
    w: w * z + pad * 2,
    h: h * z + pad * 2,
    camera: { x: pad, y: pad, z },
    items: [card('a', 0, 0, w, h, { type })],
    settings: { look: { greyHover: true } },
    state: { phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'body' }, modifiers: mods },
  };
}

const dragging = (id: string, box: { x: number; y: number; w: number; h: number }): State => ({
  phase: 'drag',
  pressed: { kind: 'item', id, zone: 'body' },
  boxes: { [id]: box },
  held: 1,
});

export function joinTile(side: Side): TileSpec {
  const z = 0.9;
  const t = { x: 0, y: 0, w: 160, h: 120 };
  const slot =
    side === 'e'
      ? { x: 168, y: 0, w: 160, h: 120 }
      : side === 'w'
        ? { x: -168, y: 0, w: 160, h: 120 }
        : side === 's'
          ? { x: 0, y: 128, w: 160, h: 120 }
          : { x: 0, y: -128, w: 160, h: 120 };
  const drag = {
    ...slot,
    x: slot.x + (side === 'e' ? 26 : side === 'w' ? -26 : 14),
    y: slot.y + (side === 's' ? 22 : side === 'n' ? -22 : 14),
  };
  const vert = side === 'e' || side === 'w';
  const ox = side === 'w' ? 230 : 60;
  const oy = side === 'n' ? 190 : 60;
  return {
    w: vert ? 420 : 280,
    h: vert ? 240 : 420,
    camera: { x: ox, y: oy, z },
    items: [card('a', t.x, t.y, t.w, t.h), card('b', drag.x, drag.y, drag.w, drag.h)],
    state: { ...dragging('b', drag), intent: { kind: 'join', targetId: 'a', side, slot } },
    overlay: { holdFromState: true },
  };
}

export const dockTile = (): TileSpec => ({
  w: 460,
  h: 300,
  camera: { x: 0, y: 0, z: 0.9 },
  items: [card('b', 120, 80, 200, 140)],
  state: {
    ...dragging('b', { x: 120, y: 80, w: 200, h: 140 }),
    intent: { kind: 'dock', side: 'left', col: 0, row: 0, rect: { x: 12, y: 12, w: 150, h: 276 } },
  },
  overlay: { holdFromState: true },
});

export const dropTile = (): TileSpec => ({
  w: 480,
  h: 300,
  camera: { x: 30, y: 30, z: 0.9 },
  items: [card('f', 0, 0, 440, 260, { type: 'frame' }), card('b', 170, 90, 120, 80, { type: 'sticky' })],
  state: {
    ...dragging('b', { x: 170, y: 90, w: 120, h: 80 }),
    intent: {
      kind: 'drop',
      targetId: 'f',
      preview: {
        rect: { x: 150, y: 40, w: 140, h: 210 },
        label: 'Drop in Doing',
        line: { x1: 160, y1: 150, x2: 280, y2: 150 },
        index: 1,
      },
    },
  },
  overlay: { holdFromState: true },
});

export const nestTile = (): TileSpec => ({
  w: 360,
  h: 330,
  camera: { x: 40, y: 30, z: 0.9 },
  items: [card('p', 0, 0, 220, 150, { type: 'sticky' }), card('b', 120, 200, 160, 80, { type: 'sticky' })],
  state: {
    ...dragging('b', { x: 120, y: 200, w: 160, h: 80 }),
    intent: { kind: 'nest', parentId: 'p', index: 0, slot: { x: 12, y: 160, w: 196, h: 64 } },
  },
  overlay: { holdFromState: true },
});

export const unlinkTile = (): TileSpec => ({
  w: 560,
  h: 260,
  camera: { x: 30, y: 60, z: 0.9 },
  items: [
    card('a', 0, 0, 160, 120, { glue: { g: 'g', ax: 'row' } }),
    card('b', 168, 0, 160, 120, { glue: { g: 'g', ax: 'row' } }),
    card('c', 380, 30, 160, 120),
  ],
  state: { ...dragging('c', { x: 380, y: 30, w: 160, h: 120 }), intent: { kind: 'unlink', ids: ['c'] } },
  overlay: { holdFromState: true },
});

export const tabTile = (): TileSpec => ({
  w: 360,
  h: 260,
  camera: { x: 40, y: 40, z: 0.9 },
  items: [card('a', 0, 0, 280, 180), card('b', 60, 40, 160, 100)],
  state: { ...dragging('b', { x: 60, y: 40, w: 160, h: 100 }), intent: { kind: 'tab', hostId: 'a', index: 1 } },
  overlay: { holdFromState: true },
});

export const guidesTile = (): TileSpec => ({
  w: 460,
  h: 300,
  camera: { x: 30, y: 30, z: 0.9 },
  items: [card('a', 0, 0, 160, 120), card('b', 220, 0, 200, 90), card('c', 60, 170, 160, 100)],
  state: {
    phase: 'drag',
    pressed: { kind: 'item', id: 'c', zone: 'body' },
    held: 1,
    guides: [
      { x1: 0, y1: -10, x2: 0, y2: 280, kind: 'edge' },
      { x1: -10, y1: 0, x2: 430, y2: 0, kind: 'edge' },
      { x1: 140, y1: 120, x2: 140, y2: 170, kind: 'gap' },
      { x1: 80, y1: -10, x2: 80, y2: 280, kind: 'center' },
    ],
  },
  overlay: { holdFromState: true },
});

export const bandTile = (): TileSpec => ({
  w: 460,
  h: 280,
  camera: { x: 30, y: 30, z: 0.9 },
  items: [card('a', 0, 0, 160, 120), card('b', 220, 40, 200, 90)],
  state: { phase: 'band', band: { x: -12, y: -14, w: 300, h: 200 }, selection: ['a', 'b'] },
});

export const touchTile = (): TileSpec => ({
  w: 340,
  h: 270,
  camera: { x: 60, y: 60, z: 0.9 },
  items: [card('a', 0, 0, 240, 160)],
  state: { touch: true, selection: ['a'], hover: { kind: 'item', id: 'a', zone: 'ne' } },
});

export function seamTile(kind: 'hover' | 'cmd' | 'cmd-seam'): TileSpec {
  const items = linkedRow();
  const base: TileSpec = { w: 560, h: 220, camera: { x: 40, y: 60, z: 0.9 }, items };
  if (kind === 'hover')
    return {
      ...base,
      state: {
        phase: 'hover',
        hover: { kind: 'seam', group: 'g', a: 'a', b: 'b', axis: 'row', rect: { x: 160, y: 0, w: 8, h: 120 } },
        modifiers: mods,
      },
    };
  if (kind === 'cmd')
    return {
      ...base,
      state: { phase: 'hover', hover: { kind: 'item', id: 'b', zone: 'body' }, modifiers: { ...mods, meta: true } },
    };
  return {
    ...base,
    state: {
      phase: 'hover',
      hover: { kind: 'seam', group: 'g', a: 'a', b: 'b', axis: 'row', rect: { x: 160, y: 0, w: 8, h: 120 } },
      modifiers: { ...mods, meta: true },
    },
  };
}

export const rotateTile = (): TileSpec => ({
  w: 320,
  h: 240,
  camera: { x: 60, y: 60, z: 0.9 },
  items: [card('a', 0, 0, 200, 140, { type: 'sticky', rot: 8 })],
  settings: { look: { zones: true } },
  state: { phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'rotate', corner: 'ne' }, modifiers: mods },
});

export const groupHoverTile = (): TileSpec => ({
  w: 560,
  h: 220,
  camera: { x: 40, y: 50, z: 0.9 },
  items: linkedRow(),
  state: { phase: 'hover', hover: { kind: 'item', id: 'b', zone: 'body' }, modifiers: mods },
});

export const resizingTile = (): TileSpec => ({
  w: 320,
  h: 240,
  camera: { x: 50, y: 50, z: 0.9 },
  items: [card('a', 0, 0, 220, 150)],
  state: {
    phase: 'resize',
    pressed: { kind: 'item', id: 'a', zone: 'se' },
    hover: { kind: 'item', id: 'a', zone: 'se' },
    held: 1,
  },
  overlay: { holdFromState: true },
});

/** A live board driven by pointer and keys: a card, a linked pair, a sticky and a docked window. Reduced motion keeps
 * the hold instant so interaction tests are deterministic. */
export const interactiveTile = (): TileSpec => ({
  w: 760,
  h: 380,
  camera: { x: 260, y: 40, z: 0.9 },
  items: [
    card('a', 0, 0, 200, 140),
    card('b', 0, 200, 160, 120, { glue: { g: 'g', ax: 'row' } }),
    card('c', 168, 200, 160, 120, { glue: { g: 'g', ax: 'row' } }),
    card('d', 260, 0, 160, 140, { type: 'sticky', rot: 4 }),
    card('k', 12, 12, 200, 356, { dock: { side: 'left', col: 0, row: 0, w: 200 } }),
  ],
  interactive: true,
  overlay: { reducedMotion: true },
});
