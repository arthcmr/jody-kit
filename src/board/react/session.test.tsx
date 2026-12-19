// The pointer session's wave-3 wiring: click-and-drag and wheel modes (D-96, D-101, D-111), pan inertia (D-109),
// edge pan while holding a card (D-117), the seam lock (D-123), the carried tier (D-110), solid zones (D-105),
// centring (D-105, D-106, D-109), E (D-95, D-114) and cards that move by their header.
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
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

  it('a pen pan glides as a mouse pan does (the app holds back the glide for a finger only)', async () => {
    const { root, ref } = setup([]);
    ptr(root, 'pointerDown', 400, 300, { pointerType: 'pen' });
    for (let i = 1; i <= 5; i++) ptr(root, 'pointerMove', 400 + i * 20, 300, { pointerType: 'pen' });
    ptr(root, 'pointerUp', 500, 300, { pointerType: 'pen' });
    const x = ref.current!.camera.get().x;
    await sleep(80);
    expect(ref.current!.camera.get().x).toBeGreaterThan(x);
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

  it('a card held with a pen pans the board at the edge too', async () => {
    const { root, ref } = setup([mk('a', 300, 200)]);
    ptr(root, 'pointerDown', 350, 250, { pointerType: 'pen' });
    await sleep(400); // the long press lifts it
    ptr(root, 'pointerMove', 350, 590, { pointerType: 'pen' });
    await sleep(120);
    expect(ref.current!.camera.get().y).toBeLessThan(0);
    ptr(root, 'pointerUp', 350, 590, { pointerType: 'pen' });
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

describe('edge pan frames (D-117)', () => {
  it('keeps one frame pending per tick, and none after stopEdge', () => {
    const q = new Map<number, FrameRequestCallback>();
    let n = 0;
    let t = 0;
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => (q.set(++n, f), n));
    vi.stubGlobal('cancelAnimationFrame', (h: number) => q.delete(h));
    const edge = () => [...q.values()].filter((f) => f.name === 'edgeTick').length;
    try {
      const { root, ref } = setup([mk('a', 300, 200)]);
      ptr(root, 'pointerDown', 350, 250);
      ptr(root, 'pointerMove', 350, 590);
      expect(edge()).toBe(1);
      for (let i = 0; i < 10; i++) {
        const due = [...q.entries()];
        q.clear();
        t += 16;
        act(() => due.forEach(([, f]) => f(t)));
        expect(edge(), `tick ${i}`).toBe(1);
      }
      expect(ref.current!.camera.get().y).toBeLessThan(0);
      ptr(root, 'pointerUp', 350, 590);
      expect(edge()).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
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

describe('window blur (keys.ts)', () => {
  it('lets go of Cmd and Shift as well as Space, without waiting for a pointer move', () => {
    const { ref } = setup([]);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Meta', metaKey: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true, metaKey: true }));
    });
    expect(ref.current!.getState().modifiers).toMatchObject({ meta: true, shift: true });
    // Cmd+Tab: the window loses focus and never sees the keys come up
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(ref.current!.getState().modifiers).toMatchObject({ meta: false, shift: false, space: false });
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

  it('a board taken away right after a double-click leaves no listener on the document', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const rem = vi.spyOn(document, 'removeEventListener');
    try {
      const { elOf, unmount } = setup([mk('a', 1000, 1000)]);
      fireEvent.doubleClick(elOf('a').firstElementChild ?? elOf('a'), { clientX: 1100, clientY: 1060 });
      const mark = add.mock.calls.find(([t]) => t === 'dblclick')?.[1];
      expect(mark).toBeTypeOf('function');
      unmount();
      expect(rem.mock.calls.some(([t, f]) => t === 'dblclick' && f === mark)).toBe(true);
    } finally {
      add.mockRestore();
      rem.mockRestore();
    }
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

// ------------------------------------------------------------------ part 2 of the sync: dock, sections, steps, clipboard

const DockSection = defineWidget({
  type: 'area',
  title: 'Section',
  render: () => <div data-jk-part="grip-strip" data-grip-strip="" style={{ height: 40 }} />,
  caps: zone({
    min: { w: 160, h: 120 },
    handles: { set: 'section' },
    nest: { accepts: () => true, layout: 'free', carry: true, geometric: true },
    drop: {
      accepts: (d, ctx) => d.every((x) => x.id !== ctx.target.id),
      over: (_d, _at, ctx) => ({ rect: { x: ctx.target.x, y: ctx.target.y, w: ctx.target.w, h: ctx.target.h } }),
      drop: () => [],
    },
  }),
});
const Wide = defineWidget({
  type: 'links',
  title: 'Links',
  render: () => <div />,
  caps: card({ min: { w: 40, h: 40 }, dock: { width: 420 } }),
});
const widgets2 = [...widgets, DockSection, Wide];

/** A board with a sidebars dock layer standing in for the full one (the session reads `[data-jk="docked"]`). */
function setupDock(items: Item[], props: Partial<React.ComponentProps<typeof Board>> = {}) {
  const docked = items.filter((it) => it.dock);
  const store = createMemoryStore(items);
  const ref = createRef<BoardRuntime>();
  const u = render(
    <Board ref={ref} store={store} widgets={widgets2} defaultCamera={{ x: 0, y: 0, z: 1 }} {...props}>
      <div data-jk="dock-layer" data-mode="sidebars">
        {docked.map((it) => (
          <section key={it.id} data-jk="docked" data-id={it.id} />
        ))}
      </div>
    </Board>,
  );
  const root = u.container.querySelector('[data-jk="board"]') as HTMLElement;
  Object.defineProperty(root, 'clientWidth', { value: 800, configurable: true });
  Object.defineProperty(root, 'clientHeight', { value: 600, configurable: true });
  const elOf = (id: string) => root.querySelector(`[data-jk="board-item"][data-id="${id}"]`) as HTMLElement;
  return { store, ref, root, elOf, ...u };
}
const html = () => document.documentElement;

describe('docking (C2, D-94, D-95, D-97)', () => {
  it('a card docks at its own width clamped to 280..480, a type with a declared width at that width', () => {
    const { root, store } = setupDock([mk('a', 100, 100), mk('l', 100, 400, { type: 'links' })]);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 400, 300);
    ptr(root, 'pointerMove', 790, 300);
    expect(html().classList.contains('jk-docking')).toBe(true);
    ptr(root, 'pointerUp', 790, 300);
    expect(store.getItem('a')!.dock).toMatchObject({ side: 'right', col: 0, row: 0, w: 280 });
    expect(html().classList.contains('jk-docking')).toBe(false);
    ptr(root, 'pointerDown', 150, 450);
    ptr(root, 'pointerMove', 400, 300);
    ptr(root, 'pointerMove', 5, 300);
    ptr(root, 'pointerUp', 5, 300);
    expect(store.getItem('l')!.dock).toMatchObject({ side: 'left', w: 420 });
  });

  it('over the dock the held card sits in its slot: fits with 24 px to spare, at most joinScale, at least 0.2', () => {
    const { root } = setupDock([mk('a', 100, 100, { w: 600, h: 500 })]);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 400, 300);
    ptr(root, 'pointerMove', 790, 300);
    const s = Number(root.style.getPropertyValue('--jd-dock-s'));
    // a 600 px card docks 480 wide: (480 - 48) / 600, under joinScale
    expect(s).toBeCloseTo(432 / 600, 2);
    expect(root.style.getPropertyValue('--jd-dock-x')).not.toBe('');
    ptr(root, 'pointerUp', 790, 300);
  });

  it('the held look over the dock is one value: the state the overlay reads is what the body CSS gets', () => {
    const { root, ref } = setupDock([mk('a', 100, 100, { w: 600, h: 500 })]);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 400, 300);
    ptr(root, 'pointerMove', 790, 300);
    const fx = ref.current!.getState().heldFx!;
    const v = (k: string) => parseFloat(root.style.getPropertyValue(k));
    expect(fx).toMatchObject({ kind: 'dock', ids: ['a'] });
    expect(fx.s).toBe(v('--jd-dock-s'));
    expect(fx.dx).toBe(v('--jd-dock-x'));
    expect(fx.dy).toBe(v('--jd-dock-y'));
    expect(fx.tilt).toBe(v('--jd-dock-r'));
    expect(fx.s).toBeLessThan(Number(DEFAULT_LOOK.joinScale));
    ptr(root, 'pointerUp', 790, 300);
    expect(ref.current!.getState().heldFx).toBeNull();
  });

  it('the held look lives on its own board root: another board sees none of it, and it goes at the end', () => {
    const one = setupDock([mk('a', 100, 100, { w: 600, h: 500 })]);
    const two = setupDock([mk('b', 100, 100)]);
    const roots = document.querySelectorAll<HTMLElement>('[data-jk="board"]');
    const [r1, r2] = [roots[0]!, roots[1]!];
    Object.defineProperty(r1, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(r1, 'clientHeight', { value: 600, configurable: true });
    ptr(r1, 'pointerDown', 150, 150);
    ptr(r1, 'pointerMove', 400, 300);
    ptr(r1, 'pointerMove', 790, 300);
    expect(one.ref.current!.getState().heldFx).toMatchObject({ kind: 'dock' });
    expect(r1.style.getPropertyValue('--jd-dock-s')).not.toBe('');
    expect(r2.style.getPropertyValue('--jd-dock-s')).toBe('');
    expect(html().style.getPropertyValue('--jd-dock-s')).toBe('');
    expect(html().style.getPropertyValue('--jd-join-t')).toBe('');
    ptr(r1, 'pointerMove', 150, 150);
    ptr(r1, 'pointerUp', 150, 150);
    expect(one.store.getItem('a')!.dock).toBeUndefined();
    expect(r1.getAttribute('style') ?? '').not.toMatch(/--jd-/);
    // a board taken away mid-drag leaves nothing behind either
    ptr(r1, 'pointerDown', 150, 450);
    two.unmount();
    expect(r2.getAttribute('style') ?? '').not.toMatch(/--jd-/);
    ptr(r1, 'pointerMove', 150, 300);
    ptr(r1, 'pointerMove', 790, 300);
    expect(r1.style.getPropertyValue('--jd-join-t')).not.toBe('');
    one.unmount();
    expect(r1.getAttribute('style') ?? '').not.toMatch(/--jd-/);
  });

  it('no new column once there are two (both sides together)', () => {
    const { root, store } = setupDock([
      mk('a', 100, 100),
      mk('d1', 0, 0, { dock: { side: 'left', col: 0, row: 0, w: 280 } }),
      mk('d2', 0, 0, { dock: { side: 'left', col: 1, row: 0, w: 280 } }),
    ]);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 400, 300);
    ptr(root, 'pointerMove', 790, 300);
    ptr(root, 'pointerUp', 790, 300);
    expect(store.getItem('a')!.dock).toBeUndefined();
  });

  it('a linked card torn off its group docks and leaves the group in the same transaction', () => {
    const g = { g: 'g1', ax: 'row' as const };
    const { root, store, ref } = setupDock([mk('a', 100, 100, { glue: g }), mk('b', 308, 100, { glue: g })]);
    // Option-click picks the one card; dragging the only selected card of a group tears it off
    act(() => ref.current!.select(['a']));
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 400, 300);
    ptr(root, 'pointerMove', 5, 300);
    ptr(root, 'pointerUp', 5, 300);
    expect(store.getItem('a')!.dock).toMatchObject({ side: 'left' });
    expect(store.getItem('a')!.glue).toBeUndefined();
    expect(store.getItem('b')!.glue).toBeUndefined();
    // one transaction: a single undo brings back both the group and the card on the board
    act(() => ref.current!.undo());
    expect(store.getItem('a')!.dock).toBeUndefined();
    expect(store.getItem('a')!.glue).toMatchObject({ g: 'g1' });
  });

  it('Float puts the window back at the nearest spot where it covers nothing', () => {
    const { store, ref } = setupDock([
      mk('c', 300, 200, { w: 200, h: 200 }),
      mk('d', 0, 0, { w: 200, h: 200, dock: { side: 'left', col: 0, row: 0, w: 280 } }),
    ]);
    act(() => ref.current!.undock('d', { x: 400, y: 300 }));
    const d = store.getItem('d')!;
    const c = store.getItem('c')!;
    expect(d.dock).toBeUndefined();
    expect(d.x < c.x + c.w && d.x + d.w > c.x && d.y < c.y + c.h && d.y + d.h > c.y).toBe(false);
  });

  it('the side handle of a docked window sizes its width; the press is the dock kind the overlay reads', () => {
    const { root, store, ref } = setupDock([mk('d', 0, 0, { dock: { side: 'right', col: 0, row: 0, w: 300 } })]);
    const r = ref.current!.dockRects!()['d']!;
    ptr(root, 'pointerDown', r.x + 2, 300);
    expect(ref.current!.getState().pressed).toMatchObject({ kind: 'dock', id: 'd', zone: 'w' });
    ptr(root, 'pointerMove', r.x - 20, 300);
    ptr(root, 'pointerMove', r.x - 38, 300);
    expect(ref.current!.getState().dockLayout?.['d']?.w).toBe(340);
    ptr(root, 'pointerUp', r.x - 38, 300);
    expect(store.getItem('d')!.dock!.w).toBe(340);
    expect(ref.current!.getState().dockLayout).toBeNull();
  });

  it('the line between two stacked windows splits them (dock.h on both)', () => {
    const { root, store, ref } = setupDock([
      mk('d', 0, 0, { dock: { side: 'right', col: 0, row: 0, w: 300 } }),
      mk('e', 0, 0, { dock: { side: 'right', col: 0, row: 1, w: 300 } }),
    ]);
    const rs = ref.current!.dockRects!();
    const a = rs['d']!;
    const b = rs['e']!;
    const y = (a.y + a.h + b.y) / 2;
    ptr(root, 'pointerDown', a.x + a.w / 2, y);
    expect(ref.current!.getState().pressed).toMatchObject({ kind: 'dock', id: 'd', zone: 's' });
    ptr(root, 'pointerMove', a.x + a.w / 2, y + 20);
    ptr(root, 'pointerMove', a.x + a.w / 2, y + 30);
    ptr(root, 'pointerUp', a.x + a.w / 2, y + 30);
    expect(store.getItem('d')!.dock!.h).toBe(Math.round(a.h + 30));
    expect(store.getItem('e')!.dock!.h).toBe(Math.round(b.h - 30));
  });

  it('dragging the seam in several moves commits start plus the final delta (windows follow the preview)', () => {
    const { root, store, ref } = setupDock([
      mk('d', 0, 0, { dock: { side: 'right', col: 0, row: 0, w: 300 } }),
      mk('e', 0, 0, { dock: { side: 'right', col: 0, row: 1, w: 300 } }),
    ]);
    const rs = ref.current!.dockRects!();
    // the docked windows have real rects that follow the preview, as the dock layer sizes them in a browser
    for (const id of ['d', 'e']) {
      const el = root.querySelector(`[data-jk="docked"][data-id="${id}"]`) as HTMLElement;
      el.getBoundingClientRect = () => {
        const b = ref.current!.getState().dockLayout?.[id] ?? rs[id]!;
        return {
          x: b.x,
          y: b.y,
          left: b.x,
          top: b.y,
          width: b.w,
          height: b.h,
          right: b.x + b.w,
          bottom: b.y + b.h,
          toJSON() {},
        } as DOMRect;
      };
    }
    const a = rs['d']!;
    const b = rs['e']!;
    const x = a.x + a.w / 2;
    const y = (a.y + a.h + b.y) / 2;
    ptr(root, 'pointerDown', x, y);
    for (const dy of [6, 12, 18, 24, 30]) ptr(root, 'pointerMove', x, y + dy);
    expect(ref.current!.getState().dockLayout?.['d']?.h).toBe(Math.round(a.h + 30));
    ptr(root, 'pointerUp', x, y + 30);
    expect(store.getItem('d')!.dock!.h).toBe(Math.round(a.h + 30));
    expect(store.getItem('e')!.dock!.h).toBe(Math.round(b.h - 30));
  });

  it('hovering a docked window gives a dock hit (not discarded), with the resize cursor on its side', async () => {
    const { root, ref } = setupDock([mk('d', 0, 0, { dock: { side: 'right', col: 0, row: 0, w: 300 } })]);
    const r = ref.current!.dockRects!()['d']!;
    fireEvent.pointerMove(root, { clientX: r.x + 2, clientY: 300, pointerId: 1, buttons: 0 });
    await waitFor(() => expect(ref.current!.getState().hover).toMatchObject({ kind: 'dock', id: 'd', zone: 'w' }));
    expect(root.style.cursor).toBe('ew-resize');
  });
});

describe('sections: organize on drop (C6, D-96, D-99, D-100)', () => {
  const area = (extra: Partial<Item> = {}) => mk('s', 0, 0, { type: 'area', w: 600, h: 400, ...extra });

  it('a card dropped into a section from outside takes the first free place, in the same transaction', () => {
    const { root, store } = setupDock([area(), mk('a', 700, 100)]);
    ptr(root, 'pointerDown', 750, 150);
    ptr(root, 'pointerMove', 600, 200);
    ptr(root, 'pointerMove', 400, 250);
    expect(html().classList.contains('jk-sectioning')).toBe(true);
    expect(root.style.getPropertyValue('--jd-sec-s')).not.toBe('');
    ptr(root, 'pointerUp', 400, 250);
    expect(html().classList.contains('jk-sectioning')).toBe(false);
    expect(store.getItem('a')).toMatchObject({ x: 48, y: 48 });
  });

  it('a card already inside moves freely; organizeOnDrop off leaves a dropped card where it lands', () => {
    const { root, store, unmount } = setupDock([area(), mk('a', 300, 200)]);
    ptr(root, 'pointerDown', 350, 250);
    ptr(root, 'pointerMove', 320, 230);
    ptr(root, 'pointerMove', 300, 220);
    expect(html().classList.contains('jk-sectioning')).toBe(false);
    ptr(root, 'pointerUp', 300, 220);
    expect(store.getItem('a')).toMatchObject({ x: 250, y: 170 });
    unmount();
    const off = setupDock([area(), mk('b', 700, 100)], { settings: { look: { organizeOnDrop: false } } });
    ptr(off.root, 'pointerDown', 750, 150);
    ptr(off.root, 'pointerMove', 600, 200);
    ptr(off.root, 'pointerMove', 400, 250);
    ptr(off.root, 'pointerUp', 400, 250);
    expect(off.store.getItem('b')).toMatchObject({ x: 350, y: 200 });
  });

  it('a section that carries the dragged cards is not organized', () => {
    const { root, store } = setupDock([area(), mk('a', 100, 100)]);
    ptr(root, 'pointerDown', 300, 20);
    ptr(root, 'pointerMove', 340, 40);
    ptr(root, 'pointerMove', 360, 60);
    ptr(root, 'pointerUp', 360, 60);
    expect(store.getItem('a')).toMatchObject({ x: 160, y: 140 });
  });

  it("the section's grab strip moves the section", () => {
    const { root, store } = setupDock([area()]);
    const strip = root.querySelector('[data-grip-strip]') as HTMLElement;
    ptr(strip, 'pointerDown', 300, 10);
    ptr(strip, 'pointerMove', 330, 30);
    ptr(strip, 'pointerMove', 350, 50);
    ptr(strip, 'pointerUp', 350, 50);
    expect(store.getItem('s')).toMatchObject({ x: 50, y: 40 });
  });
});

describe('steps (D-94, D-95, D-97)', () => {
  const st = (id: string, x: number, y: number, extra: Partial<Item> = {}) =>
    mk(id, x, y, { type: 'sticky', w: 160, h: 112, data: { text: id }, ...extra });
  const step = (id: string, order: number) =>
    st(id, 0, 112 + 8 + order * 50, { h: 44, parent: { id: 't', order }, data: { text: id, size: 'small' } });

  it('a note held over a task sits in the step slot (jk-stepping) and the steps from the slot down part', () => {
    const { root, elOf } = setupDock([st('t', 0, 0), step('s0', 0), step('s1', 1), st('n', 500, 0)]);
    ptr(root, 'pointerDown', 560, 50);
    ptr(root, 'pointerMove', 300, 100);
    ptr(root, 'pointerMove', 80, 140);
    expect(html().classList.contains('jk-stepping')).toBe(true);
    const s = Number(root.style.getPropertyValue('--jd-step-s'));
    expect(s).toBeGreaterThanOrEqual(0.2);
    expect(s).toBeLessThanOrEqual(Number(DEFAULT_LOOK.joinScale ?? 1));
    expect(elOf('s0').getAttribute('data-step-shift')).toBe('open');
    expect(elOf('s1').getAttribute('data-step-shift')).toBe('open');
    ptr(root, 'pointerMove', 600, 400);
    expect(elOf('s0').getAttribute('data-step-shift')).toBe('closed');
    expect(html().classList.contains('jk-stepping')).toBe(false);
    ptr(root, 'pointerUp', 600, 400);
  });

  it('over the step slot the state carries the same fit and slide as --jd-step-*; a reorder in its thread none', () => {
    const { root, ref } = setupDock([st('t', 0, 0), step('s0', 0), step('s1', 1), st('n', 500, 0)]);
    ptr(root, 'pointerDown', 560, 50);
    ptr(root, 'pointerMove', 300, 100);
    ptr(root, 'pointerMove', 80, 140);
    const fx = ref.current!.getState().heldFx!;
    const v = (k: string) => parseFloat(root.style.getPropertyValue(k));
    expect(fx).toMatchObject({ kind: 'step', ids: ['n'] });
    expect(fx.s).toBe(v('--jd-step-s'));
    expect(fx.dx).toBe(v('--jd-step-x'));
    expect(fx.dy).toBe(v('--jd-step-y'));
    ptr(root, 'pointerUp', 600, 400);
    ptr(root, 'pointerDown', 80, 190);
    ptr(root, 'pointerMove', 80, 160);
    ptr(root, 'pointerMove', 80, 140);
    expect(ref.current!.getState().intent?.kind).toBe('nest');
    expect(ref.current!.getState().heldFx ?? null).toBeNull();
    ptr(root, 'pointerUp', 80, 140);
  });

  it('a step moved inside its own thread gets no stepping look', () => {
    const { root } = setupDock([st('t', 0, 0), step('s0', 0), step('s1', 1)]);
    ptr(root, 'pointerDown', 80, 190);
    ptr(root, 'pointerMove', 80, 160);
    ptr(root, 'pointerMove', 80, 140);
    expect(html().classList.contains('jk-stepping')).toBe(false);
    ptr(root, 'pointerUp', 80, 140);
  });

  it('a step dragged out of its thread is a normal note again', () => {
    const { root, store } = setupDock([st('t', 0, 0), step('s0', 0)]);
    ptr(root, 'pointerDown', 80, 140);
    ptr(root, 'pointerMove', 300, 300);
    ptr(root, 'pointerMove', 500, 400);
    ptr(root, 'pointerUp', 500, 400);
    const s = store.getItem('s0')!;
    expect(s.parent).toBeUndefined();
    expect(s).toMatchObject({ w: 160, h: 112 });
    expect((s.data as { size?: string }).size).toBeUndefined();
  });

  it('Option-drag copies a step without its task as a normal note', () => {
    const { root, store } = setupDock([st('t', 0, 0), step('s0', 0)]);
    ptr(root, 'pointerDown', 80, 140, { altKey: true });
    ptr(root, 'pointerMove', 300, 300, { altKey: true });
    ptr(root, 'pointerMove', 500, 400, { altKey: true });
    ptr(root, 'pointerUp', 500, 400, { altKey: true });
    const copy = store
      .getOrder()
      .map((id) => store.getItem(id)!)
      .find((o) => !['t', 's0'].includes(o.id))!;
    expect(copy.parent).toBeUndefined();
    expect(copy).toMatchObject({ w: 160, h: 112 });
    expect(store.getItem('s0')!.parent?.id).toBe('t');
  });

  it('a step pasted alone goes back into its thread under the one copied, and the next paste under that one', () => {
    const { store, ref } = setupDock([st('t', 0, 0), step('s0', 0), step('s1', 1)]);
    act(() => ref.current!.select(['s0']));
    act(() => ref.current!.copy());
    act(() => ref.current!.paste({ x: 900, y: 900 }));
    const kids = () =>
      store
        .getOrder()
        .map((id) => store.getItem(id)!)
        .filter((o) => o.parent?.id === 't')
        .sort((a, b) => a.parent!.order! - b.parent!.order!)
        .map((o) => o.id);
    const first = kids();
    expect(first.length).toBe(3);
    expect(first[0]).toBe('s0');
    expect(first[2]).toBe('s1');
    act(() => ref.current!.paste({ x: 900, y: 900 }));
    const second = kids();
    expect(second.length).toBe(4);
    expect(second[1]).toBe(first[1]);
    expect(second[3]).toBe('s1');
    // laid out: dense orders and stacked boxes
    const ys = second.map((id) => store.getItem(id)!.y);
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
  });
});
