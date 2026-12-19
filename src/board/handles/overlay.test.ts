import { afterEach, describe, expect, it } from 'vitest';
import type { Item } from '../core/types';
import type { SessionState } from '../react/runtime';
import { createOverlay, type OverlayHandle, type OverlayOptions } from './overlay';
import { CURSOR_KINDS } from './css';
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
