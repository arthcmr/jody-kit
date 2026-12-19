import { afterEach, describe, expect, it } from 'vitest';
import type { Item } from '../core/types';
import type { SessionState } from '../react/runtime';
import { createOverlay, dockClipPath, type OverlayHandle, type OverlayOptions } from './overlay';
import { CURSOR_KINDS, LAYER_CSS } from './css';
import { LOCK_D, LOCK_OPEN_D } from './icons';
import type { Capabilities } from '../core/types';
import { minZ } from '../core/geometry/cameraMath';
import { createFakeRuntime, type FakeRuntime, type FakeRuntimeOptions } from './testing/fakeRuntime';

const card = (id: string, x: number, y: number, w: number, h: number, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'card',
  x,
  y,
  w,
  h,
  data: {},
  ...extra,
});
const linked = (): Item[] => [
  card('a', 0, 0, 160, 120, { glue: { g: 'g', ax: 'row' } }),
  card('b', 168, 0, 160, 120, { glue: { g: 'g', ax: 'row' } }),
  card('c', 336, 0, 160, 120, { glue: { g: 'g', ax: 'row' } }),
];
const mods = { shift: false, alt: false, meta: false, space: false };

let cleanup: Array<() => void> = [];
afterEach(() => {
  cleanup.forEach((f) => f());
  cleanup = [];
});

function mount(o: Partial<FakeRuntimeOptions> & { state?: Partial<SessionState> } = {}, opts: OverlayOptions = {}) {
  const root = document.createElement('div');
  root.setAttribute('data-jk', 'board');
  const host = document.createElement('div');
  root.appendChild(host);
  document.body.appendChild(root);
  const rt: FakeRuntime = createFakeRuntime({
    items: [card('a', 0, 0, 200, 140)],
    camera: { x: 50, y: 50, z: 0.9 },
    ...o,
  });
  rt.setRoot(root);
  const h: OverlayHandle = createOverlay(rt, host, { reducedMotion: true, ...opts });
  cleanup.push(() => {
    h.dispose();
    root.remove();
  });
  const set = (patch: Partial<SessionState>) => {
    rt.setState(patch);
    h.redraw();
  };
  const q = (part: string) => Array.from(root.querySelectorAll<Element>(`[data-jk-part="${part}"]`));
  const d = (part: string) => root.querySelector(`[data-jk-part="${part}"]`)?.getAttribute('d') ?? '';
  return { root, host, rt, h, set, q, d };
}

describe('mount and dispose', () => {
  it('mounts one aria-hidden layer, the under layer first in the root, and registers with the runtime', () => {
    const { root, host, rt } = mount();
    const layer = host.querySelector('[data-jk="handles"]')!;
    expect(layer.getAttribute('aria-hidden')).toBe('true');
    expect(root.firstElementChild!.getAttribute('data-jk')).toBe('handles-under');
    expect(rt.overlays).toBe(1);
  });
  it('dispose removes every element, the cursor and the registration', () => {
    const { root, rt, h, set } = mount();
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' } });
    expect(root.hasAttribute('data-jk-cursor')).toBe(true);
    h.dispose();
    expect(root.querySelector('[data-jk="handles"]')).toBeNull();
    expect(root.querySelector('[data-jk="handles-under"]')).toBeNull();
    expect(root.hasAttribute('data-jk-cursor')).toBe(false);
    expect(root.style.getPropertyValue('--jk-cursor')).toBe('');
    expect(rt.overlays).toBe(0);
    h.dispose();
    expect(rt.overlays).toBe(0);
  });
  it('injects its own stylesheet and inline layout, so it works without the preset CSS', () => {
    const { host } = mount();
    const layer = host.querySelector<HTMLElement>('[data-jk="handles"]')!;
    const sheet = layer.querySelector('style[data-jk-part="css"]')!;
    expect(sheet.textContent).toContain('var(--jk-c-point)');
    expect(sheet.textContent).toContain('.jk-handles-svg');
    expect(layer.style.position).toBe('absolute');
    expect(layer.style.pointerEvents).toBe('none');
    const svg = layer.querySelector<SVGSVGElement>('svg')!;
    expect(svg.style.width).toBe('100%');
    expect(svg.style.overflow).toBe('visible');
  });
  it('sets a custom url cursor variable for every page cursor kind, and dispose clears them', () => {
    const { root, h, set } = mount();
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'body' } });
    for (const k of CURSOR_KINDS)
      expect(root.style.getPropertyValue('--jk-c-' + k)).toMatch(/^url\("?data:image\/svg\+xml/);
    expect(root.style.getPropertyValue('--jk-cursor')).toMatch(/^url\(/);
    h.dispose();
    for (const k of CURSOR_KINDS) expect(root.style.getPropertyValue('--jk-c-' + k)).toBe('');
    expect(root.hasAttribute('data-jk-far')).toBe(false);
  });
  it('marks reduced motion on the layer', () => {
    const { host } = mount();
    expect(host.querySelector('[data-jk="handles"]')!.hasAttribute('data-reduced')).toBe(true);
  });
  it('redraws by itself when the session changes (no requestAnimationFrame: synchronously)', () => {
    const { rt, d } = mount();
    rt.setState({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' } });
    return new Promise<void>((res) =>
      requestAnimationFrame(() => {
        expect(d('line')).not.toBe('');
        res();
      }),
    );
  });
});

describe('hover handles', () => {
  it('a side shows the edge line, a corner the corner curve, the body neither', () => {
    const { set, d, root } = mount();
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' } });
    expect(d('line')).not.toBe('');
    expect(d('arc')).toBe('');
    expect(root.getAttribute('data-jk-cursor-name')).toBe('resize');
    set({ hover: { kind: 'item', id: 'a', zone: 'ne', corner: 'ne' } });
    expect(d('line')).toBe('');
    expect(d('arc')).not.toBe('');
    set({ hover: { kind: 'item', id: 'a', zone: 'body' } });
    expect(d('line')).toBe('');
    expect(d('arc')).toBe('');
    expect(root.getAttribute('data-jk-cursor-name')).toBe('open');
    expect(root.getAttribute('data-jk-cursor')).toBe('soft');
  });
  it('no handles where the item does not resize, or on a side it does not allow', () => {
    const { set, d } = mount({
      caps: (it) => (it.id === 'a' ? { resize: { min: { w: 10, h: 10 }, sides: ['e'] } } : {}),
    });
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'n' } });
    expect(d('line')).toBe('');
    set({ hover: { kind: 'item', id: 'a', zone: 'e' } });
    expect(d('line')).not.toBe('');
    set({ hover: { kind: 'item', id: 'a', zone: 'ne', corner: 'ne' } });
    expect(d('arc')).toBe('');
  });
  it('no handles with another tool, on touch, while panning or holding Space', () => {
    const { set, d } = mount();
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' }, tool: 'sticky' });
    expect(d('line')).toBe('');
    set({ tool: 'select', modifiers: { ...mods, space: true } });
    expect(d('line')).toBe('');
    set({ modifiers: mods, touch: true });
    expect(d('line')).toBe('');
  });
  it('below the minimum zoom there are no edge handles; zoomed far out, grey corners on body hover', () => {
    const { set, d, rt } = mount();
    rt.setCamera({ z: 0.2 });
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' } });
    expect(d('line')).toBe('');
    set({ hover: { kind: 'item', id: 'a', zone: 'body' } });
    expect(d('corners')).not.toBe('');
  });
  it('at 100% a plain body hover shows no grey corners; a linked group shows one set round the row', () => {
    const one = mount();
    one.set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'body' } });
    expect(one.d('corners')).toBe('');
    const grp = mount({ items: linked() });
    grp.set({ phase: 'hover', hover: { kind: 'item', id: 'b', zone: 'body' } });
    const c = grp.d('corners');
    expect(c).not.toBe('');
    // four corners, each an M...L... run
    expect(c.split('M').length - 1).toBe(4);
  });
  it('handles draw straight: a stored rotation is ignored (C1)', () => {
    const turned = { ...card('a', 0, 0, 200, 140), rot: 20 } as ReturnType<typeof card>;
    const { set, root } = mount({ items: [turned] });
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' } });
    expect(root.querySelector('[data-jk-part="handles"]')!.getAttribute('transform')).toBeNull();
    expect(root.querySelector('[data-jk-part="zones"]')).toBeNull();
  });
});

describe('press, hold and resize', () => {
  it('a body press holds the card: blue corners on it, closed hand, no ring', () => {
    const { set, root, q } = mount({ state: { selection: ['a'] } });
    set({ phase: 'press', pressed: { kind: 'item', id: 'a', zone: 'body' } });
    const corners = root.querySelector('[data-jk-part="corners"]')!;
    expect(corners.hasAttribute('data-held')).toBe(true);
    expect(corners.getAttribute('d')).not.toBe('');
    expect(root.getAttribute('data-jk-cursor-name')).toBe('grab');
    expect(q('ring').length).toBe(0);
  });
  it('resizing does not hold the card: grey corners elsewhere and the blue arc on the dragged corner', () => {
    const { set, root, d } = mount();
    set({
      phase: 'resize',
      pressed: { kind: 'item', id: 'a', zone: 'se', corner: 'se' },
      hover: { kind: 'item', id: 'a', zone: 'se', corner: 'se' },
      held: 1,
    });
    const corners = root.querySelector('[data-jk-part="corners"]')!;
    expect(corners.hasAttribute('data-held')).toBe(false);
    expect(d('arc')).not.toBe('');
    expect(corners.getAttribute('d')!.split('M').length - 1).toBe(3);
    expect(root.getAttribute('data-jk-cursor')).toBe('force');
  });
  it('holdFromState follows state.held (draw mode trims the corners)', () => {
    const { set, d } = mount({}, { holdFromState: true, holdMode: 'draw' });
    set({ phase: 'press', pressed: { kind: 'item', id: 'a', zone: 'body' }, held: 0.25 });
    const part = d('corners');
    set({ held: 1 });
    expect(d('corners').length).toBeGreaterThan(part.length);
  });
  it('after letting go the card stays quiet (no grey corners) until the pointer leaves it', () => {
    const { set, d, rt } = mount();
    rt.setCamera({ z: 0.3 });
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'body' } });
    expect(d('corners')).not.toBe('');
    set({ phase: 'press', pressed: { kind: 'item', id: 'a', zone: 'body' } });
    set({ phase: 'hover', pressed: null });
    expect(d('corners')).toBe('');
    set({ hover: null, phase: 'idle' });
    set({ hover: { kind: 'item', id: 'a', zone: 'body' }, phase: 'hover' });
    expect(d('corners')).not.toBe('');
  });
});

describe('selection', () => {
  it('one ring per selected card; one round a fully selected linked group', () => {
    const { set, q } = mount({ items: [...linked(), card('d', 0, 200, 100, 80)] });
    set({ selection: ['d'] });
    expect(q('ring').length).toBe(1);
    set({ selection: ['a', 'b', 'c'] });
    expect(q('ring').length).toBe(1);
    set({ selection: ['a', 'b'] });
    expect(q('ring').length).toBe(2);
  });
  it('a docked stack fully selected gets one ring', () => {
    const items = [
      card('a', 12, 12, 200, 130, { dock: { side: 'left', col: 0, row: 0, w: 200 } }),
      card('b', 12, 150, 200, 138, { dock: { side: 'left', col: 0, row: 1, w: 200 } }),
    ];
    const { set, q } = mount({ items });
    set({ selection: ['a', 'b'] });
    expect(q('ring').length).toBe(1);
    set({ selection: ['a'] });
    expect(q('ring').length).toBe(1);
    expect(q('ring')[0]!.getAttribute('d')).not.toBe('');
  });
  it('no rings while editing; carried cards lose theirs while dragging', () => {
    const { set, q } = mount({ items: [card('a', 0, 0, 100, 80), card('b', 200, 0, 100, 80)] });
    set({ selection: ['a', 'b'], editing: 'a' });
    expect(q('ring').length).toBe(0);
    set({
      editing: null,
      phase: 'drag',
      pressed: { kind: 'item', id: 'a', zone: 'body' },
      active: ['a'],
      boxes: { a: { x: 10, y: 0, w: 100, h: 80 } },
    });
    expect(q('ring').length).toBe(1);
  });
  it('the keyboard focus ring', () => {
    const { set, q } = mount();
    set({ focused: 'a' });
    expect(q('focus-ring').length).toBe(1);
    set({ focused: null });
    expect(q('focus-ring').length).toBe(0);
  });
  it('touch: large handles on the selection only, with 44 px targets', () => {
    const { set, q } = mount();
    set({ touch: true, selection: ['a'] });
    expect(q('touch-corner').length).toBe(4);
    expect(q('touch-edge').length).toBe(4);
    expect(q('touch-target').every((e) => e.getAttribute('r') === '22')).toBe(true);
    set({ selection: [] });
    expect(q('touch-corner').length).toBe(0);
  });
});

describe('seams', () => {
  const seam = {
    kind: 'seam' as const,
    group: 'g',
    a: 'a',
    b: 'b',
    axis: 'row' as const,
    rect: { x: 160, y: 0, w: 8, h: 120 },
  };
  it('hovering a seam shows its line and the resize cursor', () => {
    const { set, d, root } = mount({ items: linked() });
    set({ phase: 'hover', hover: seam });
    expect(d('line')).not.toBe('');
    expect(root.getAttribute('data-jk-cursor-name')).toBe('resize');
  });
  it('Cmd over a linked card: a broken-link pill on each of its seams', () => {
    const { set, q } = mount({ items: linked() });
    set({ phase: 'hover', hover: { kind: 'item', id: 'b', zone: 'body' }, modifiers: { ...mods, meta: true } });
    expect(q('pill').length).toBe(2);
    set({ hover: { kind: 'item', id: 'a', zone: 'body' } });
    expect(q('pill').length).toBe(1);
  });
  it('Cmd on a seam: the lock line over the cards that keep their size', () => {
    const { set, q } = mount({ items: linked() });
    set({ phase: 'hover', hover: seam, modifiers: { ...mods, meta: true } });
    expect(q('pill').length).toBe(1);
    expect(q('seam').length).toBe(1);
  });
});

describe('intent previews', () => {
  const drag = (id: string): Partial<SessionState> => ({
    phase: 'drag',
    pressed: { kind: 'item', id, zone: 'body' },
    boxes: { [id]: { x: 200, y: 0, w: 160, h: 120 } },
    active: [id],
  });
  it('join: the slot under the cards, the glow, the seam and the link pill on top', () => {
    const { set, root, q } = mount({ items: [card('a', 0, 0, 160, 120), card('b', 200, 0, 160, 120)] });
    set({ ...drag('b'), intent: { kind: 'join', targetId: 'a', side: 'e', slot: { x: 168, y: 0, w: 160, h: 120 } } });
    expect(root.querySelector('[data-jk="handles-under"] [data-jk-part="join-slot"]')).not.toBeNull();
    expect(q('join-glow').length).toBe(1);
    expect(q('join-seam').length).toBe(1);
    expect(q('join-pill').length).toBe(1);
  });
  it('dock: the slot, seam and pill in screen space', () => {
    const { set, q } = mount({ items: [card('b', 100, 80, 200, 140)] });
    set({
      ...drag('b'),
      intent: { kind: 'dock', side: 'left', col: 0, row: 0, rect: { x: 12, y: 12, w: 150, h: 276 } },
    });
    const slot = q('dock-slot')[0] as HTMLElement;
    expect(slot.style.left).toBe('12px');
    expect(slot.style.height).toBe('276px');
    expect(q('join-pill').length).toBe(1);
  });
  it('drop: tint, ring, insertion line, and the pill text set as text, never markup', () => {
    const { set, q, root } = mount({
      items: [card('f', 0, 0, 440, 260, { type: 'frame' }), card('b', 170, 90, 120, 80)],
    });
    set({
      ...drag('b'),
      intent: {
        kind: 'drop',
        targetId: 'f',
        preview: {
          rect: { x: 150, y: 40, w: 140, h: 210 },
          label: '<b>Doing</b>',
          line: { x1: 160, y1: 150, x2: 280, y2: 150 },
        },
      },
    });
    expect(q('drop-tint').length).toBe(1);
    expect(q('drop-ring').length).toBe(1);
    expect(q('drop-line').length).toBe(1);
    const pill = q('drop-pill')[0]!;
    expect(pill.textContent).toBe('<b>Doing</b>');
    expect(root.querySelector('[data-jk-part="drop-pill"] b')).toBeNull();
  });
  it('nest, tab and unlink previews', () => {
    const { set, q } = mount({ items: [card('p', 0, 0, 220, 150, { type: 'sticky' }), card('b', 120, 200, 160, 80)] });
    set({ ...drag('b'), intent: { kind: 'nest', parentId: 'p', index: 0, slot: { x: 12, y: 160, w: 196, h: 64 } } });
    expect(q('nest-ring').length).toBe(1);
    expect(q('nest-slot').length).toBe(1);
    set({ intent: { kind: 'tab', hostId: 'p', index: 1 } });
    expect(q('nest-ring').length).toBe(0);
    expect(q('tab-ring').length).toBe(1);
    expect(q('tab-row').length).toBe(1);
    set({ intent: { kind: 'unlink', ids: ['b'] } });
    expect(q('unlink-pill').length).toBe(1);
    set({ intent: null });
    expect(q('unlink-pill').length).toBe(0);
  });
  it('nest into a stack parent (steps): no ring and no slot, over the task or moved inside its own thread (D-95, D-97)', () => {
    const stack: Capabilities = { nest: { accepts: () => true, layout: 'stack', carry: true } };
    const { set, q, d } = mount({
      items: [
        card('t', 0, 0, 160, 112, { type: 'sticky' }),
        card('s0', 0, 120, 160, 44, { type: 'sticky', parent: { id: 't', order: 0 } }),
        card('n', 300, 0, 160, 112, { type: 'sticky' }),
      ],
      caps: (it) => (it.id === 't' ? stack : {}),
    });
    const previews = () =>
      ['nest-ring', 'nest-slot', 'join-slot', 'join-seam', 'join-pill', 'drop-line', 'drop-ring'].flatMap(q).length;
    set({
      ...drag('n'),
      held: 1,
      intent: { kind: 'nest', parentId: 't', index: 0, slot: { x: 0, y: 120, w: 160, h: 44 } },
    });
    expect(previews()).toBe(0);
    set({
      ...drag('s0'),
      held: 1,
      intent: { kind: 'nest', parentId: 't', index: 0, slot: { x: 0, y: 120, w: 160, h: 44 } },
    });
    expect(previews()).toBe(0);
    // the held card's own corners stay
    expect(d('corners')).not.toBe('');
  });
  it('the held card over a slot: its handles take the session look (heldFx), the fit and the slide included', () => {
    // camera x 50, y 50, z 0.9; b's middle is at world (200, 150)
    const cases: Array<[SessionState['intent'], NonNullable<SessionState['heldFx']>]> = [
      [
        { kind: 'dock', side: 'left', col: 0, row: 0, rect: { x: 12, y: 12, w: 150, h: 276 } },
        { kind: 'dock', s: 0.4, tilt: -1.5, dx: -100, dy: 20, ids: ['b'] },
      ],
      [
        { kind: 'nest', parentId: 't', index: 0, slot: { x: 0, y: 300, w: 160, h: 44 } },
        { kind: 'step', s: 0.25, tilt: -1.5, dx: -120, dy: 172, ids: ['b'] },
      ],
      [
        { kind: 'drop', targetId: 't', preview: {} },
        { kind: 'section', s: 0.85, tilt: -1.5, dx: 0, dy: 0, ids: ['b'] },
      ],
    ];
    for (const [intent, heldFx] of cases) {
      const { set, root, d } = mount({ items: [card('t', 0, 260, 160, 112), card('b', 100, 80, 200, 140)] });
      set({ ...drag('b'), boxes: { b: { x: 100, y: 80, w: 200, h: 140 } }, held: 1, intent, heldFx });
      const cx = 50 + (200 + heldFx.dx) * 0.9;
      const cy = 50 + (150 + heldFx.dy) * 0.9;
      const tr = root.querySelector('[data-jk-part="handles"]')!.getAttribute('transform') ?? '';
      const m = /rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)/.exec(tr)!;
      expect(Number(m[1])).toBeCloseTo(-1.5, 3);
      expect(Number(m[2])).toBeCloseTo(cx, 1);
      expect(Number(m[3])).toBeCloseTo(cy, 1);
      // the corners hug a card heldFx.s times its size: no wider than it plus their reach, centred on it
      const xs = (d('corners').match(/-?\d+(\.\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 0);
      const w = 200 * 0.9 * heldFx.s;
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(w + 40);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(w - 40);
      expect((Math.max(...xs) + Math.min(...xs)) / 2).toBeCloseTo(cx, 0);
      cleanup.forEach((f) => f());
      cleanup = [];
    }
  });
  it('guides and the marquee', () => {
    const { set, q } = mount();
    set({
      phase: 'drag',
      guides: [
        { x1: 0, y1: 0, x2: 0, y2: 200, kind: 'edge' },
        { x1: 10, y1: 140, x2: 10, y2: 200, kind: 'gap' },
      ],
    });
    expect(q('guide').length).toBe(2);
    expect(q('guide')[0]!.getAttribute('x1')).toBe('50');
    set({ guides: [], phase: 'band', band: { x: 0, y: 0, w: 100, h: 50 } });
    const band = q('band')[0] as HTMLElement;
    expect(band.style.width).toBe('90px');
  });
});

describe('cursor mode', () => {
  it("cursor 'none' leaves the root alone", () => {
    const { set, root } = mount({}, { cursor: 'none' });
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' } });
    expect(root.hasAttribute('data-jk-cursor')).toBe(false);
  });
  it('creation tools force the crosshair', () => {
    const { set, root } = mount();
    set({ tool: 'section' });
    expect(root.getAttribute('data-jk-cursor-name')).toBe('crosshair');
    expect(root.style.getPropertyValue('--jk-cursor')).toBe('crosshair');
  });
});

// ------------------------------------------------------------------------------------------ sync to jody-app 12424b6

const sectionCaps: Capabilities = {
  resize: { min: { w: 160, h: 120 }, sides: 'all', noEdges: ['n'] },
  zone: true,
  handles: { set: 'section' },
};
const stickyCaps: Capabilities = { resize: { min: { w: 80, h: 80 } }, handles: { set: 'sticky', minZoom: 76 } };
const cardCaps: Capabilities = { resize: { min: { w: 40, h: 40 }, sides: 'all' } };
/** The handle line's centre along its axis (linePath: M at cx + a, the Q's end at cx + b, a = -b). */
const centre = (d: string, axis: 'x' | 'y') => {
  const m = /^M([-\d.]+) ([-\d.]+)Q[-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+)/.exec(d)!;
  return axis === 'x' ? (+m[1]! + +m[3]!) / 2 : (+m[2]! + +m[4]!) / 2;
};

describe('sections (D-96, D-120, D-122)', () => {
  const sec = () =>
    mount({
      items: [card('s', 0, 0, 400, 300, { type: 'area' })],
      caps: () => sectionCaps,
    });
  it('no top edge handle; the top corners and the other edges still size it', () => {
    const { set, d } = sec();
    set({ phase: 'hover', hover: { kind: 'item', id: 's', zone: 'n' } });
    expect(d('line')).toBe('');
    set({ hover: { kind: 'item', id: 's', zone: 'nw', corner: 'nw' } });
    expect(d('arc')).not.toBe('');
    set({ hover: { kind: 'item', id: 's', zone: 's' } });
    expect(d('line')).not.toBe('');
  });
  it('its corners use the section set (aGap...), not the card sets', () => {
    const a = sec();
    a.set({ phase: 'hover', hover: { kind: 'item', id: 's', zone: 'nw', corner: 'nw' } });
    const b = mount({
      items: [card('s', 0, 0, 400, 300, { type: 'area' })],
      caps: () => sectionCaps,
      settings: { look: { aGap: 40 } },
    });
    b.set({ phase: 'hover', hover: { kind: 'item', id: 's', zone: 'nw', corner: 'nw' } });
    expect(b.d('arc')).not.toBe(a.d('arc'));
    // the same item declaring no set draws the card set: changing aGap does nothing there
    const c1 = mount({ items: [card('s', 0, 0, 400, 300, { type: 'area' })], caps: () => cardCaps });
    const c2 = mount({
      items: [card('s', 0, 0, 400, 300, { type: 'area' })],
      caps: () => cardCaps,
      settings: { look: { aGap: 40 } },
    });
    c1.set({ phase: 'hover', hover: { kind: 'item', id: 's', zone: 'nw', corner: 'nw' } });
    c2.set({ phase: 'hover', hover: { kind: 'item', id: 's', zone: 'nw', corner: 'nw' } });
    expect(c2.d('arc')).toBe(c1.d('arc'));
  });
  it('a selected section draws the board outline (selStroke) like a card', () => {
    const { set, q } = sec();
    set({ selection: ['s'] });
    expect(q('ring').length).toBe(1);
    expect(q('ring')[0]!.getAttribute('stroke-width')).toBe('3');
    expect(q('ring')[0]!.getAttribute('d')).toMatch(/^M/);
  });
});

describe('sticky sizing handles below their minZoom (D-100)', () => {
  it('none below 76%, as the hit test; on touch neither', () => {
    const { set, d, q, rt } = mount({ items: [card('n', 0, 0, 200, 200, { type: 'sticky' })], caps: () => stickyCaps });
    rt.setCamera({ z: 0.7 });
    set({ phase: 'hover', hover: { kind: 'item', id: 'n', zone: 'e' } });
    expect(d('line')).toBe('');
    set({ hover: { kind: 'item', id: 'n', zone: 'se', corner: 'se' } });
    expect(d('arc')).toBe('');
    rt.setCamera({ z: 0.76 });
    set({ hover: { kind: 'item', id: 'n', zone: 'e' } });
    expect(d('line')).not.toBe('');
    rt.setCamera({ z: 0.7 });
    set({ hover: null, phase: 'idle', touch: true, selection: ['n'] });
    expect(q('touch-corner').length).toBe(0);
    expect(q('touch-edge').length).toBe(0);
  });
  it('agrees with the fake runtime hit test: no sizing zone where nothing is drawn', () => {
    const { rt } = mount({ items: [card('n', 0, 0, 200, 200, { type: 'sticky' })], caps: () => stickyCaps });
    rt.setCamera({ x: 0, y: 0, z: 0.7 });
    expect(rt.hitTest({ x: 138, y: 70 })).toEqual({ kind: 'item', id: 'n', zone: 'body' });
    rt.setCamera({ x: 0, y: 0, z: 0.8 });
    expect(rt.hitTest({ x: 158, y: 80 })).toMatchObject({ kind: 'item', id: 'n', zone: 'e' });
  });
});

describe('grey corners follow the board lab rules only (D-91, D-94)', () => {
  it('not on a plain hover at 100%; at 60% or less yes; never a hover tilt', () => {
    const { set, d, rt, root } = mount();
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'body' } });
    expect(d('corners')).toBe('');
    rt.setCamera({ z: minZ() });
    expect(rt.camera.label()).toBeLessThanOrEqual(60);
    set({ hover: { kind: 'item', id: 'a', zone: 'body' } });
    expect(d('corners')).not.toBe('');
    expect(root.querySelector('[data-jk-part="handles"]')!.getAttribute('transform')).toBeNull();
  });
});

describe('edge handle follows the pointer (v02 mode follow)', () => {
  it('slides toward the pointer along its side, clamped at the corner radius', () => {
    // card a: screen 50..230 x 50..410 at z 0.9 (middle 230); arcR 24 and a 70 px handle: it slides 121 px each way
    const { set, d } = mount({ items: [card('a', 0, 0, 200, 400)] });
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' }, pointer: { x: 230, y: 230 } });
    expect(centre(d('line'), 'y')).toBeCloseTo(230, 0);
    set({ pointer: { x: 230, y: 300 } });
    expect(centre(d('line'), 'y')).toBeCloseTo(300, 0);
    set({ pointer: { x: 230, y: 900 } });
    expect(centre(d('line'), 'y')).toBeCloseTo(230 + 121, 0);
  });
  it('static mode keeps it centred', () => {
    const { set, d } = mount({ items: [card('a', 0, 0, 200, 400)], settings: { look: { mode: 'static' } } });
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' }, pointer: { x: 230, y: 300 } });
    expect(centre(d('line'), 'y')).toBeCloseTo(230, 0);
  });
});

describe('docked windows (D-97, D-98, D-99)', () => {
  const stack = () => [
    card('a', 12, 12, 360, 300, { dock: { side: 'left', col: 0, row: 0, w: 360 } }),
    card('b', 12, 320, 360, 300, { dock: { side: 'left', col: 0, row: 1, w: 360 } }),
    card('r', 1000, 12, 360, 600, { dock: { side: 'right', col: 0, row: 0, w: 360 } }),
    card('c', 500, 100, 200, 140),
  ];
  it('only the side towards the board: e on the left dock, w on the right; no corners, no bottom edge', () => {
    const { set, d, rt } = mount({ items: stack(), caps: () => cardCaps });
    set({ phase: 'hover', hover: { kind: 'dock', id: 'a', zone: 'e' }, pointer: { x: 372, y: 150 } });
    expect(d('line')).not.toBe('');
    set({ hover: { kind: 'dock', id: 'r', zone: 'w' }, pointer: { x: 1000, y: 300 } });
    expect(d('line')).not.toBe('');
    set({ hover: { kind: 'dock', id: 'r', zone: 'e' } });
    expect(d('line')).toBe('');
    set({ hover: { kind: 'dock', id: 'a', zone: 'se' } });
    expect(d('arc')).toBe('');
    set({ hover: { kind: 'dock', id: 'b', zone: 's' } });
    expect(d('line')).toBe('');
    // not zoomed: at any camera zoom, even below minz
    rt.setCamera({ z: 0.2 });
    set({ hover: { kind: 'dock', id: 'a', zone: 'e' } });
    expect(d('line')).not.toBe('');
  });
  it('the side handle slides to within 6 px of the window ends', () => {
    const { set, d } = mount({ items: stack(), caps: () => cardCaps });
    set({ phase: 'hover', hover: { kind: 'dock', id: 'r', zone: 'w' }, pointer: { x: 1000, y: 2000 } });
    // window 12..612, handle 70 long: centre stops at 612 - 6 - 35
    expect(centre(d('line'), 'y')).toBeCloseTo(612 - 6 - 35, 0);
  });
  it('one seam handle between stacked windows, following the pointer along the seam', () => {
    const { set, d, q } = mount({ items: stack(), caps: () => cardCaps });
    set({ phase: 'hover', hover: { kind: 'dock', id: 'a', zone: 's' }, pointer: { x: 100, y: 316 } });
    expect(d('line')).not.toBe('');
    expect(centre(d('line'), 'x')).toBeCloseTo(100, 0);
    set({ pointer: { x: 250, y: 316 } });
    expect(centre(d('line'), 'x')).toBeCloseTo(250, 0);
    // clamped 10 px plus half the handle from the window ends: 12 + 10 + 35
    set({ pointer: { x: 0, y: 316 } });
    expect(centre(d('line'), 'x')).toBeCloseTo(12 + 10 + 35, 0);
    expect(q('corners')[0]!.getAttribute('d') ?? '').toBe('');
  });
  it('the seam handle eases toward the pointer (1 - exp(-30 dt)) when motion is allowed', () => {
    const { set, d, h } = mount({ items: stack(), caps: () => cardCaps }, { reducedMotion: false });
    set({ phase: 'hover', hover: { kind: 'dock', id: 'a', zone: 's' }, pointer: { x: 192, y: 316 } });
    const first = centre(d('line'), 'x');
    set({ pointer: { x: 300, y: 316 } });
    h.redraw();
    const next = centre(d('line'), 'x');
    expect(next).toBeGreaterThanOrEqual(first);
    expect(next).toBeLessThanOrEqual(300);
  });
  it('never corner arcs on a docked window: not on hover of a stack, not when held, at any zoom', () => {
    const { set, d, rt } = mount({ items: stack(), caps: () => cardCaps });
    set({ phase: 'hover', hover: { kind: 'dock', id: 'a', zone: 'body' } });
    expect(d('corners')).toBe('');
    rt.setCamera({ z: 0.4 });
    set({ phase: 'press', pressed: { kind: 'dock', id: 'a', zone: 'body' }, held: 1 });
    expect(d('corners')).toBe('');
  });
  it('agrees with the fake runtime hit test (core dockHitTest)', () => {
    const { rt } = mount({ items: stack(), caps: () => cardCaps });
    expect(rt.hitTest({ x: 374, y: 150 })).toEqual({ kind: 'dock', id: 'a', zone: 'e' });
    expect(rt.hitTest({ x: 370, y: 14 })).toEqual({ kind: 'dock', id: 'a', zone: 'e' });
    expect(rt.hitTest({ x: 200, y: 316 })).toEqual({ kind: 'dock', id: 'a', zone: 's' });
    expect(rt.hitTest({ x: 200, y: 618 })).toEqual({ kind: 'dock', id: 'b', zone: 'body' });
    expect(rt.hitTest({ x: 996, y: 300 })).toEqual({ kind: 'dock', id: 'r', zone: 'w' });
  });
});

describe('the layer over docked windows (D-103, D-107)', () => {
  const items = () => [
    card('k', 12, 12, 360, 500, { dock: { side: 'left', col: 0, row: 0, w: 360 } }),
    card('c', 300, 100, 200, 140),
  ];
  const svgOf = (root: HTMLElement) => root.querySelector<SVGSVGElement>('[data-jk-part="svg"]')!;
  it('sits at --z-handles and rises to --z-handles-dock when raised; --z-engine is no longer read', () => {
    expect(LAYER_CSS).toContain('.jk-handles-svg{position:absolute');
    expect(LAYER_CSS).toContain('z-index:var(--z-handles,54)');
    expect(LAYER_CSS).toContain('.jk-handles-svg[data-raised]{z-index:var(--z-handles-dock,59)}');
    expect(LAYER_CSS).not.toContain('--z-engine');
  });
  it('is clipped round every docked window, except while on a docked window handle', () => {
    const { set, root } = mount({ items: items(), caps: () => cardCaps });
    set({ phase: 'hover', hover: { kind: 'item', id: 'c', zone: 'w' } });
    const svg = svgOf(root);
    expect(svg.hasAttribute('data-raised')).toBe(false);
    expect(svg.style.getPropertyValue('clip-path')).toMatch(/^path\(evenodd/);
    set({ hover: { kind: 'dock', id: 'k', zone: 'e' } });
    expect(svg.hasAttribute('data-raised')).toBe(true);
    expect(svg.style.getPropertyValue('clip-path')).toBe('');
    set({ phase: 'resize', pressed: { kind: 'dock', id: 'k', zone: 'e' }, hover: null });
    expect(svg.hasAttribute('data-raised')).toBe(true);
    set({ phase: 'idle', pressed: null });
    expect(svg.hasAttribute('data-raised')).toBe(false);
  });
  it('no clip without docked windows', () => {
    const { set, root } = mount();
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'e' } });
    expect(svgOf(root).style.getPropertyValue('clip-path')).toBe('');
  });
  it('dockClipPath: the whole layer plus one rounded hole per window, radius min(24, w/2, h/2)', () => {
    expect(dockClipPath([], 800, 600)).toBe('');
    const p = dockClipPath([{ l: 10, t: 20, r: 370, b: 520 }], 800, 600);
    expect(p.startsWith('M-20000 -20000H20800V20600H-20000Z M34 20H346A24 24 0 0 1 370 44')).toBe(true);
    const small = dockClipPath([{ l: 0, t: 0, r: 30, b: 20 }], 800, 600);
    expect(small).toContain('A10 10');
  });
});

describe('seam lock (D-123)', () => {
  const seam = {
    kind: 'seam' as const,
    group: 'g',
    a: 'a',
    b: 'b',
    axis: 'row' as const,
    rect: { x: 160, y: 0, w: 8, h: 120 },
  };
  it('by default nothing extra on a seam; with Cmd the line with an OPEN lock', () => {
    const { set, q } = mount({ items: linked() });
    set({ phase: 'hover', hover: seam });
    expect(q('seam').length).toBe(0);
    expect(q('pill').length).toBe(0);
    set({ modifiers: { ...mods, meta: true } });
    expect(q('seam').length).toBe(1);
    const icon = q('pill-icon')[0]!.getAttribute('d');
    expect(icon).toBe(LOCK_OPEN_D);
    expect(icon).not.toBe(LOCK_D);
  });
});

describe('arrow cursor colour reads the accent (C5)', () => {
  // the v02 `arrowCol: 'blue'` colours the resize arrows (glyph group 'arrow'); the pointer stays black
  const arrow = (root: HTMLElement) => decodeURIComponent(root.style.getPropertyValue('--jk-c-ew')).toLowerCase();
  it('blue arrows take --acc from the board root and follow a change of accent', async () => {
    const { root, set } = mount();
    root.style.setProperty('--acc', '#ff7e29');
    document.documentElement.setAttribute('data-accent', 'orange');
    await Promise.resolve();
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'body' } });
    expect(arrow(root)).toContain('#ff7e29');
    root.style.setProperty('--acc', '#0b99ff');
    document.documentElement.removeAttribute('data-accent');
    await Promise.resolve();
    set({ hover: { kind: 'item', id: 'a', zone: 'e' } });
    expect(arrow(root)).toContain('#0b99ff');
    expect(arrow(root)).not.toContain('#ff7e29');
  });
  it('without an accent the palette cursor blue', () => {
    const { root, set } = mount();
    set({ phase: 'hover', hover: { kind: 'item', id: 'a', zone: 'body' } });
    expect(arrow(root)).toContain('#1180ff');
  });
});
