// The pointer session's wave-3 wiring: click-and-drag and wheel modes (D-96, D-101, D-111), pan inertia (D-109),
// edge pan while holding a card (D-117), the seam lock (D-123), the carried tier (D-110), solid zones (D-105),
// centring (D-105, D-106, D-109), E (D-95, D-114) and cards that move by their header.
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Item } from '../core/types';
import { Board, card, createMemoryStore, defineWidget, note, zone, type BoardRuntime } from './index';
import type { WidgetRenderProps } from './defs';
import { edgePanSettingsOf, glideSettingsOf, parseBezier } from './motionSettings';
import { DEFAULT_LOOK } from '../core/model/settings';

beforeAll(() => {
  if (typeof window.PointerEvent === 'undefined') {
    class PE extends MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
        this.pointerType = init.pointerType ?? 'mouse';
      }
    }
    (window as unknown as { PointerEvent: unknown }).PointerEvent = PE;
  }
});
afterEach(() => {
  delete document.documentElement.dataset.reducedMotion;
});

const Plain = defineWidget({
  type: 'card',
  title: 'Card',
  render: () => <div data-card="">card</div>,
  caps: card({ min: { w: 40, h: 40 } }),
});
function HeadBody() {
  return (
    <div>
      <div data-jk-part="header" data-testid="head">
        Head
      </div>
      <div data-testid="body">Body</div>
    </div>
  );
}
const HeaderOnly = defineWidget({
  type: 'chip',
  title: 'Chip',
  render: HeadBody,
  caps: card({ min: { w: 40, h: 40 }, move: { handle: 'header' } }),
});
const Claims = defineWidget({
  type: 'viewer',
  title: 'Viewer',
  render: () => <div data-testid="viewer" onDoubleClick={(e) => e.stopPropagation()} />,
  caps: card({ min: { w: 40, h: 40 } }),
});
function Editable({ api }: WidgetRenderProps) {
  return api.editing ? <textarea aria-label="text" autoFocus /> : <div>text</div>;
}
const Text = defineWidget({ type: 'text', title: 'Text', render: Editable, caps: card({ min: { w: 40, h: 40 } }) });
const Sticky = defineWidget({ type: 'sticky', title: 'Sticky', render: () => <div>sticky</div>, caps: note() });
const Section = defineWidget({
  type: 'section',
  title: 'Section',
  render: () => <div />,
  // members by position, as the kit's sections
  caps: zone({
    min: { w: 160, h: 120 },
    handles: { set: 'section' },
    nest: { accepts: () => true, layout: 'free', carry: true, geometric: true },
  }),
});
const Template = defineWidget({
  type: 'frame',
  title: 'Template',
  render: () => <div />,
  caps: zone({ min: { w: 160, h: 120 }, solid: true }),
});
const widgets = [Plain, HeaderOnly, Claims, Text, Sticky, Section, Template];

const mk = (id: string, x: number, y: number, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'card',
  x,
  y,
  w: 200,
  h: 120,
  data: {},
  ...extra,
});

type PtrType = 'pointerDown' | 'pointerMove' | 'pointerUp';
const ptr = (el: Element, type: PtrType, x: number, y: number, extra: Record<string, unknown> = {}) =>
  fireEvent[type](el, {
    clientX: x,
    clientY: y,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    buttons: type === 'pointerUp' ? 0 : 1,
    ...extra,
  });
const sleep = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));

function setup(items: Item[], props: Partial<React.ComponentProps<typeof Board>> = {}) {
  const store = createMemoryStore(items);
  const ref = createRef<BoardRuntime>();
  const u = render(<Board ref={ref} store={store} widgets={widgets} defaultCamera={{ x: 0, y: 0, z: 1 }} {...props} />);
  const root = u.container.querySelector('[data-jk="board"]') as HTMLElement;
  // jsdom lays nothing out: give the viewport a size
  Object.defineProperty(root, 'clientWidth', { value: 800, configurable: true });
  Object.defineProperty(root, 'clientHeight', { value: 600, configurable: true });
  const elOf = (id: string) => root.querySelector(`[data-jk="board-item"][data-id="${id}"]`) as HTMLElement;
  return { store, ref, root, elOf, ...u };
}

describe('dragMode (D-96, C4)', () => {
  it('puts data-drag-mode on the root and follows the prop', () => {
    const { root, rerender, store, ref } = setup([]);
    expect(root.getAttribute('data-drag-mode')).toBe('select');
    rerender(<Board ref={ref} store={store} widgets={widgets} defaultCamera={{ x: 0, y: 0, z: 1 }} dragMode="pan" />);
    expect(root.getAttribute('data-drag-mode')).toBe('pan');
  });

  it('select (default): a drag on the empty board draws a band, the camera stays', () => {
    const { root, ref } = setup([mk('a', 100, 100)]);
    ptr(root, 'pointerDown', 50, 50);
    ptr(root, 'pointerMove', 400, 400);
    ptr(root, 'pointerUp', 400, 400);
    expect(ref.current!.getState().selection).toEqual(['a']);
    expect(ref.current!.camera.get()).toMatchObject({ x: 0, y: 0 });
  });

  it('pan: a drag on the empty board pans; the closed hand shows only once it moves (D-108)', () => {
    const { root, ref } = setup([mk('a', 100, 100)], { dragMode: 'pan' });
    ptr(root, 'pointerDown', 50, 50);
    expect(root.hasAttribute('data-panning')).toBe(false);
    ptr(root, 'pointerMove', 90, 70);
    expect(root.hasAttribute('data-panning')).toBe(true);
    ptr(root, 'pointerUp', 90, 70);
    expect(ref.current!.camera.get()).toMatchObject({ x: 40, y: 20 });
    expect(ref.current!.getState().selection).toEqual([]);
    expect(root.hasAttribute('data-panning')).toBe(false);
  });

  it('pan: Shift or Cmd selects instead', () => {
    for (const mod of [{ shiftKey: true }, { metaKey: true }]) {
      const { root, ref, unmount } = setup([mk('a', 100, 100)], { dragMode: 'pan' });
      ptr(root, 'pointerDown', 50, 50, mod);
      ptr(root, 'pointerMove', 400, 400, mod);
      ptr(root, 'pointerUp', 400, 400, mod);
      expect(ref.current!.getState().selection).toEqual(['a']);
      expect(ref.current!.camera.get()).toMatchObject({ x: 0, y: 0 });
      unmount();
    }
  });

  it('pan: a click on the empty board clears the selection', () => {
    const { root, ref } = setup([mk('a', 100, 100)], { dragMode: 'pan' });
    act(() => ref.current!.select(['a']));
    ptr(root, 'pointerDown', 600, 500);
    ptr(root, 'pointerUp', 600, 500);
    expect(ref.current!.getState().selection).toEqual([]);
  });

  it('pan: a drag inside a zone always selects what is in it', () => {
    const { root, ref } = setup([mk('s', 0, 0, { type: 'section', w: 700, h: 500 }), mk('a', 100, 150)], {
      dragMode: 'pan',
    });
    ptr(root, 'pointerDown', 60, 100);
    ptr(root, 'pointerMove', 400, 400);
    ptr(root, 'pointerUp', 400, 400);
    expect(ref.current!.getState().selection).toEqual(['a']);
    expect(ref.current!.camera.get()).toMatchObject({ x: 0, y: 0 });
  });

  it('a click on the empty inside of an unlocked section selects the smallest one; not a locked one', () => {
    const { root, ref, store } = setup([
      mk('big', 0, 0, { type: 'section', w: 700, h: 500 }),
      mk('small', 100, 100, { type: 'section', w: 300, h: 300 }),
    ]);
    ptr(root, 'pointerDown', 200, 250);
    ptr(root, 'pointerUp', 200, 250);
    expect(ref.current!.getState().selection).toEqual(['small']);
    ptr(root, 'pointerDown', 600, 450);
    ptr(root, 'pointerUp', 600, 450);
    expect(ref.current!.getState().selection).toEqual(['big']);
    act(() =>
      store.apply({
        ops: [{ op: 'patch', id: 'big', set: { locked: true } }],
        label: 'lock',
        undo: 'step',
        source: 'user',
      }),
    );
    ptr(root, 'pointerDown', 600, 450);
    ptr(root, 'pointerUp', 600, 450);
    expect(ref.current!.getState().selection).toEqual([]);
  });

  it('a click on the empty inside of a template (not a section) does not select it', () => {
    const { root, ref } = setup([mk('t', 0, 0, { type: 'frame', w: 600, h: 400 })]);
    ptr(root, 'pointerDown', 300, 300);
    ptr(root, 'pointerUp', 300, 300);
    expect(ref.current!.getState().selection).toEqual([]);
  });

  it('data-cursor="select" over the empty inside of a zone, and in pan mode with Shift on the empty board', async () => {
    const { root } = setup([mk('s', 0, 0, { type: 'section', w: 400, h: 400 })], { dragMode: 'pan' });
    ptr(root, 'pointerMove', 200, 300, { buttons: 0 });
    await waitFor(() => expect(root.getAttribute('data-cursor')).toBe('select'));
    // the empty board in pan mode keeps the arrow (D-108)
    ptr(root, 'pointerMove', 600, 500, { buttons: 0 });
    await waitFor(() => expect(root.hasAttribute('data-cursor')).toBe(false));
    // Shift down without a move: the select cursor at once
    fireEvent.keyDown(window, { key: 'Shift', shiftKey: true });
    await waitFor(() => expect(root.getAttribute('data-cursor')).toBe('select'));
    fireEvent.keyUp(window, { key: 'Shift', shiftKey: false });
    await waitFor(() => expect(root.hasAttribute('data-cursor')).toBe(false));
    // a press takes it away
    ptr(root, 'pointerMove', 200, 300, { buttons: 0 });
    await waitFor(() => expect(root.getAttribute('data-cursor')).toBe('select'));
    ptr(root, 'pointerDown', 200, 300);
    expect(root.hasAttribute('data-cursor')).toBe(false);
    ptr(root, 'pointerUp', 200, 300);
  });
});

describe('wheelMode (D-101, D-111)', () => {
  const wheel = (root: Element, init: Record<string, unknown>) =>
    fireEvent.wheel(root, { clientX: 400, clientY: 300, deltaX: 0, deltaY: 100, deltaMode: 0, ...init });

  it('scroll (default): a mouse wheel pans, Cmd zooms', () => {
    const { root, ref } = setup([]);
    wheel(root, {});
    expect(ref.current!.camera.get()).toMatchObject({ x: 0, y: -100, z: 1 });
    wheel(root, { metaKey: true });
    expect(ref.current!.camera.get().z).toBeLessThan(1);
  });

  it('zoom: a mouse wheel zooms, Shift + wheel pans, a trackpad still pans', () => {
    const { root, ref } = setup([], { wheelMode: 'zoom' });
    wheel(root, {});
    const z = ref.current!.camera.get().z;
    expect(z).toBeLessThan(1);
    const x = ref.current!.camera.get().x;
    wheel(root, { shiftKey: true, deltaX: 100, deltaY: 0 });
    expect(ref.current!.camera.get()).toMatchObject({ x: x - 100, z });
    // a trackpad: small fractional deltas
    wheel(root, { deltaX: 3, deltaY: 4.5 });
    expect(ref.current!.camera.get().z).toBe(z);
  });

  it('a pinch (Ctrl from the browser, no Ctrl key held) zooms pinchBoost times faster than Ctrl held', () => {
    const a = setup([]);
    wheel(a.root, { ctrlKey: true, deltaY: 10 });
    const pinch = a.ref.current!.camera.get().z;
    a.unmount();
    const b = setup([]);
    fireEvent.keyDown(window, { key: 'Control', ctrlKey: true });
    wheel(b.root, { ctrlKey: true, deltaY: 10 });
    fireEvent.keyUp(window, { key: 'Control' });
    const held = b.ref.current!.camera.get().z;
    expect(Math.log(pinch)).toBeCloseTo(Math.log(held) * 2.5, 5);
  });
});

describe('pan inertia (D-109, D-112, D-116)', () => {
  const flick = (root: HTMLElement, pointerType = 'mouse') => {
    ptr(root, 'pointerDown', 400, 300, { button: 1, pointerType });
    for (let i = 1; i <= 5; i++) ptr(root, 'pointerMove', 400 + i * 20, 300, { pointerType });
    ptr(root, 'pointerUp', 500, 300, { pointerType });
  };

  it('a mouse pan glides on after release and slows down', async () => {
    const { root, ref } = setup([]);
    flick(root);
    const x0 = ref.current!.camera.get().x;
    expect(x0).toBe(100);
    await sleep(120);
    const x1 = ref.current!.camera.get().x;
    expect(x1).toBeGreaterThan(x0);
    await sleep(120);
    const x2 = ref.current!.camera.get().x;
    expect(x2 - x1).toBeLessThan(x1 - x0);
  });

  it('a press stops the glide', async () => {
    const { root, ref } = setup([]);
    flick(root);
    await sleep(40);
    ptr(root, 'pointerDown', 700, 500);
    const x = ref.current!.camera.get().x;
    await sleep(80);
    expect(ref.current!.camera.get().x).toBe(x);
    ptr(root, 'pointerUp', 700, 500);
  });

  it('no glide with panInertia off, under reduced motion, or after a touch pan', async () => {
    const off = setup([], { settings: { look: { panInertia: false } } });
    flick(off.root);
    await sleep(80);
    expect(off.ref.current!.camera.get().x).toBe(100);
    off.unmount();

    document.documentElement.dataset.reducedMotion = 'true';
    const rm = setup([]);
    flick(rm.root);
    await sleep(80);
    expect(rm.ref.current!.camera.get().x).toBe(100);
    rm.unmount();
    delete document.documentElement.dataset.reducedMotion;

    const touch = setup([]);
    ptr(touch.root, 'pointerDown', 400, 300, { pointerType: 'touch' });
    for (let i = 1; i <= 5; i++) ptr(touch.root, 'pointerMove', 400 + i * 20, 300, { pointerType: 'touch' });
    ptr(touch.root, 'pointerUp', 500, 300, { pointerType: 'touch' });
    const x = touch.ref.current!.camera.get().x;
    await sleep(80);
    expect(touch.ref.current!.camera.get().x).toBe(x);
  });

  it('unmounting stops it', async () => {
    const { root, ref, unmount } = setup([]);
    flick(root);
    const rt = ref.current!;
    unmount();
    await sleep(30);
    const x = rt.camera.get().x;
    await sleep(60);
    expect(rt.camera.get().x).toBe(x);
  });
});

describe('edge pan while holding a card (D-117, A5)', () => {
  it('pans at the edge, keeps the card under the pointer and commits where it ends', async () => {
    const { root, ref, store } = setup([mk('a', 300, 200)]);
    ptr(root, 'pointerDown', 350, 250);
    ptr(root, 'pointerMove', 350, 590);
    await sleep(120);
    const cam = ref.current!.camera.get();
    expect(cam.y).toBeLessThan(0);
    const box = ref.current!.boxOf('a')!;
    // the card is where the pointer is in the world
    expect(box.y).toBeCloseTo(200 + 340 - cam.y, 0);
    ptr(root, 'pointerUp', 350, 590);
    const y = store.getItem('a')!.y;
    expect(Math.abs(y - (540 - cam.y))).toBeLessThanOrEqual(8);
    const c1 = ref.current!.camera.get();
    await sleep(60);
    expect(ref.current!.camera.get()).toEqual(c1);
  });

  it('is off with dragEdge false and away from the edge', async () => {
    const { root, ref } = setup([mk('a', 300, 200)], { settings: { look: { dragEdge: false } } });
    ptr(root, 'pointerDown', 350, 250);
    ptr(root, 'pointerMove', 350, 590);
    await sleep(80);
    expect(ref.current!.camera.get().y).toBe(0);
    ptr(root, 'pointerUp', 350, 590);
    const b = setup([mk('b', 300, 200)]);
    ptr(b.root, 'pointerDown', 350, 250);
    ptr(b.root, 'pointerMove', 360, 300);
    await sleep(80);
    expect(b.ref.current!.camera.get()).toMatchObject({ x: 0, y: 0 });
    ptr(b.root, 'pointerUp', 360, 300);
  });
});

describe('seam between linked cards (D-123)', () => {
  const linked = () => [
    mk('a', 0, 0, { w: 240, glue: { g: 'g', ax: 'row' } }),
    mk('b', 248, 0, { w: 240, glue: { g: 'g', ax: 'row' } }),
  ];
  it('the second card keeps its size by default; Cmd lets it give way', () => {
    const { root, store } = setup(linked());
    ptr(root, 'pointerDown', 244, 60);
    ptr(root, 'pointerMove', 284, 60);
    ptr(root, 'pointerUp', 284, 60);
    expect(store.getItem('a')!.w).toBe(280);
    expect(store.getItem('b')).toMatchObject({ x: 288, w: 240 });

    const m = setup(linked());
    ptr(m.root, 'pointerDown', 244, 60, { metaKey: true });
    ptr(m.root, 'pointerMove', 284, 60, { metaKey: true });
    // the overlay draws the open lock from the session's modifiers
    expect(m.ref.current!.getState().modifiers.meta).toBe(true);
    ptr(m.root, 'pointerUp', 284, 60, { metaKey: true });
    expect(m.store.getItem('a')!.w).toBe(280);
    expect(m.store.getItem('b')).toMatchObject({ x: 288, w: 200 });
  });
});

describe('zones you drag stay on top (D-110) and solid zones keep the safe distance (D-105)', () => {
  it('a moving section and its cards take the carried tier without the lifted look, then go back', () => {
    const { root, elOf } = setup([mk('s', 0, 0, { type: 'section', w: 400, h: 300 }), mk('a', 100, 100)]);
    ptr(root, 'pointerDown', 200, 20);
    ptr(root, 'pointerMove', 240, 40);
    for (const id of ['s', 'a']) {
      expect(elOf(id).hasAttribute('data-carried')).toBe(true);
      expect(elOf(id).hasAttribute('data-lifted')).toBe(false);
      expect(elOf(id).style.zIndex).toContain('--z-carried');
    }
    ptr(root, 'pointerUp', 240, 40);
    for (const id of ['s', 'a']) {
      expect(elOf(id).hasAttribute('data-carried')).toBe(false);
      expect(elOf(id).style.zIndex).not.toContain('--z-carried');
    }
  });

  it('a held card takes the lifted tier', () => {
    const { root, elOf } = setup([mk('a', 100, 100)]);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 190, 170);
    expect(elOf('a').hasAttribute('data-lifted')).toBe(true);
    expect(elOf('a').style.zIndex).toContain('--z-lifted');
    ptr(root, 'pointerUp', 190, 170);
  });

  it('a solid zone stops at the safe distance from a card; a section does not', () => {
    const run = (type: string) => {
      const { root, store, unmount } = setup([mk('z', 0, 0, { type, w: 200, h: 200 }), mk('c', 300, 0, { w: 100 })]);
      ptr(root, 'pointerDown', 100, 20);
      ptr(root, 'pointerMove', 180, 20);
      ptr(root, 'pointerMove', 250, 20);
      ptr(root, 'pointerUp', 250, 20);
      const x = store.getItem('z')!.x;
      unmount();
      return x;
    };
    expect(run('frame')).toBeLessThanOrEqual(300 - 24 - 200);
    expect(run('section')).toBe(150);
  });
});

describe('centring (D-105, D-106, D-109)', () => {
  it('camera.centerOn takes a list and an explicit zoom, clamped to the limits', () => {
    const { ref } = setup([mk('a', 0, 0), mk('b', 400, 200)]);
    act(() => ref.current!.camera.centerOn(['a', 'b'], { zoom: 1, animate: false }));
    // the box 0..600 x 0..320 in the middle of 800 x 600
    expect(ref.current!.camera.get()).toEqual({ x: 100, y: 140, z: 1 });
    act(() => ref.current!.camera.centerOn('a', { zoom: 99, animate: false }));
    expect(ref.current!.camera.get().z).toBe(ref.current!.settings.maxZoom);
    act(() => ref.current!.camera.centerOn('a', { zoom: 'fit', animate: false }));
    expect(ref.current!.camera.get().z).toBe(ref.current!.settings.fullZoom);
  });

  it('a double-click centres a plain card at 100%', async () => {
    document.documentElement.dataset.reducedMotion = 'true';
    const { elOf, ref } = setup([mk('a', 1000, 1000)]);
    fireEvent.doubleClick(elOf('a').firstElementChild ?? elOf('a'), { clientX: 1100, clientY: 1060 });
    await waitFor(() => expect(ref.current!.camera.get().z).toBe(ref.current!.settings.fullZoom));
    const z = ref.current!.settings.fullZoom;
    expect(ref.current!.camera.get()).toEqual({ z, x: 400 - 1100 * z, y: 300 - 1060 * z });
    // a card with no editor does not stay in editing
    expect(ref.current!.getState().editing).toBe(null);
  });

  it('not with dblCenter off, not on a zone, not when the card claims the double-click, not when it edits', async () => {
    document.documentElement.dataset.reducedMotion = 'true';
    const cases: [Item, Partial<React.ComponentProps<typeof Board>>?][] = [
      [mk('a', 1000, 1000), { settings: { look: { dblCenter: false } } }],
      [mk('a', 1000, 1000, { type: 'viewer' })],
      [mk('a', 1000, 1000, { type: 'section', w: 400, h: 300 })],
    ];
    for (const [it, props] of cases) {
      const { elOf, ref, getByTestId, unmount } = setup([it], props);
      const target = it.type === 'viewer' ? getByTestId('viewer') : elOf('a');
      fireEvent.doubleClick(target, { clientX: 1100, clientY: 1020 });
      await sleep(10);
      expect(ref.current!.camera.get()).toEqual({ x: 0, y: 0, z: 1 });
      unmount();
    }
    const t = setup([mk('a', 1000, 1000, { type: 'text' })]);
    fireEvent.doubleClick(t.elOf('a'), { clientX: 1100, clientY: 1020 });
    await sleep(10);
    expect(t.ref.current!.getState().editing).toBe('a');
    expect(t.ref.current!.camera.get()).toEqual({ x: 0, y: 0, z: 1 });
  });

  it('C centres the card under the pointer (its linked group), else the selection', async () => {
    document.documentElement.dataset.reducedMotion = 'true';
    const { root, ref } = setup([
      mk('a', 0, 0, { w: 160, glue: { g: 'g', ax: 'row' } }),
      mk('b', 168, 0, { w: 160, glue: { g: 'g', ax: 'row' } }),
      mk('c', 1000, 1000),
    ]);
    act(() => ref.current!.select(['c']));
    ptr(root, 'pointerMove', 50, 50, { buttons: 0 });
    await waitFor(() => expect(ref.current!.getState().hover).toMatchObject({ id: 'a' }));
    fireEvent.keyDown(root, { key: 'c', code: 'KeyC' });
    const z = ref.current!.settings.fullZoom;
    expect(ref.current!.camera.get()).toEqual({ z, x: 400 - 164 * z, y: 300 - 60 * z });
    fireEvent.pointerLeave(root);
    fireEvent.keyDown(root, { key: 'c', code: 'KeyC' });
    expect(ref.current!.camera.get()).toEqual({ z, x: 400 - 1100 * z, y: 300 - 1060 * z });
  });
});

describe('E folds (D-95, D-114)', () => {
  it('on a note with steps (or a step) it folds or opens the steps', () => {
    const { root, ref, store } = setup([
      mk('p', 0, 0, { type: 'sticky', w: 160, h: 160 }),
      mk('s1', 0, 200, { type: 'sticky', w: 160, h: 80, parent: { id: 'p', order: 0 } }),
    ]);
    act(() => ref.current!.select(['p']));
    fireEvent.keyDown(root, { key: 'e', code: 'KeyE' });
    expect(store.getItem('p')!.fold).toBe(true);
    act(() => ref.current!.select(['s1']));
    fireEvent.keyDown(root, { key: 'e', code: 'KeyE' });
    expect(store.getItem('p')!.fold).toBe(false);
  });

  it('a card that folds folds or opens; a note without steps is left alone', () => {
    const { root, ref, store } = setup([mk('a', 0, 0), mk('n', 400, 0, { type: 'sticky', w: 160, h: 160 })]);
    act(() => ref.current!.select(['a']));
    fireEvent.keyDown(root, { key: 'e', code: 'KeyE' });
    expect(store.getItem('a')!.fold).toBe(true);
    fireEvent.keyDown(root, { key: 'e', code: 'KeyE' });
    expect(store.getItem('a')!.fold).toBeFalsy();
    act(() => ref.current!.select(['n']));
    fireEvent.keyDown(root, { key: 'e', code: 'KeyE' });
    expect(store.getItem('n')!.fold).toBeFalsy();
  });
});

describe('caps.move { handle: "header" }', () => {
  it('moves only from the header; a press elsewhere selects', () => {
    const { root, store, ref, getByTestId } = setup([mk('h', 100, 100, { type: 'chip' })]);
    const body = getByTestId('body');
    ptr(body, 'pointerDown', 150, 180);
    ptr(root, 'pointerMove', 250, 280);
    ptr(root, 'pointerUp', 250, 280);
    expect(store.getItem('h')).toMatchObject({ x: 100, y: 100 });
    expect(ref.current!.getState().selection).toEqual(['h']);
    const head = getByTestId('head');
    ptr(head, 'pointerDown', 150, 130);
    ptr(root, 'pointerMove', 250, 230);
    ptr(root, 'pointerUp', 250, 230);
    expect(store.getItem('h')).toMatchObject({ x: 200, y: 200 });
  });
});

describe('motion settings', () => {
  it('reads the glide and edge pan keys from the look bag', () => {
    expect(parseBezier('cubic-bezier(0.15, 0.85, 0.25, 1)')).toEqual([0.15, 0.85, 0.25, 1]);
    expect(parseBezier('linear')).toBe(null);
    const gs = glideSettingsOf(DEFAULT_LOOK);
    expect(gs).toMatchObject({ panInertia: true, panGlide: 200, panInertiaMax: 8.4, piCurve: 'friction' });
    expect(gs.piEase).toEqual([0.15, 0.85, 0.25, 1]);
    expect(edgePanSettingsOf({ ...DEFAULT_LOOK, dragEdge: false })).toMatchObject({
      dragEdge: false,
      deZone: 48,
      deMin: 0.3,
      deMax: 3.6,
      deRamp: 160,
      deCurve: 1.6,
    });
  });
});
