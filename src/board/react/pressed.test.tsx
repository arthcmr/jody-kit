// The session contract the handles overlay reads: pressed, phase, hover, active, and the board's own fallbacks.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Item } from '../core/types';
import { Board, createMemoryStore, defineWidget, card, type BoardRuntime } from './index';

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

const W = defineWidget({
  type: 'card',
  title: 'Card',
  render: () => <div data-card="">card</div>,
  caps: card({ min: { w: 80, h: 60 } }),
});
const mk = (id: string, x: number, y: number): Item => ({ id, type: 'card', x, y, w: 200, h: 120, data: {} });
const ptr = (el: Element, type: 'pointerDown' | 'pointerMove' | 'pointerUp', x: number, y: number) =>
  fireEvent[type](el, {
    clientX: x,
    clientY: y,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    buttons: type === 'pointerUp' ? 0 : 1,
  });

function setup(items: Item[]) {
  const store = createMemoryStore(items);
  const ref = createRef<BoardRuntime>();
  const u = render(
    <Board
      ref={ref}
      store={store}
      widgets={[W]}
      defaultCamera={{ x: 0, y: 0, z: 1 }}
      settings={{ look: { joinScale: 0.85, joinTilt: -1.5 } } as never}
    />,
  );
  const root = u.container.querySelector('[data-jk="board"]') as HTMLElement;
  const el = (id: string) => root.querySelector(`[data-jk="board-item"][data-id="${id}"]`) as HTMLElement;
  return { store, rt: () => ref.current!, root, el };
}

describe('pressed contract', () => {
  it('a body press sets the body hit, kept through the drag, cleared on release', () => {
    const { rt, root } = setup([mk('a', 100, 100)]);
    ptr(root, 'pointerDown', 150, 150);
    expect(rt().getState().pressed).toEqual({ kind: 'item', id: 'a', zone: 'body' });
    expect(rt().getState().phase).toBe('press');
    ptr(root, 'pointerMove', 170, 170);
    ptr(root, 'pointerMove', 200, 200);
    expect(rt().getState().phase).toBe('drag');
    expect(rt().getState().pressed).toMatchObject({ zone: 'body' });
    expect(rt().getState().active).toEqual(['a']);
    ptr(root, 'pointerUp', 200, 200);
    expect(rt().getState().pressed).toBeNull();
    expect(rt().getState().phase).toBe('idle');
  });

  it('a click (no drag) clears it too', () => {
    const { rt, root } = setup([mk('a', 100, 100)]);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerUp', 150, 150);
    expect(rt().getState().pressed).toBeNull();
    expect(rt().getState().phase).toBe('idle');
  });

  it('an edge or corner press sets the handle zone, and resize keeps it', () => {
    const { rt, root } = setup([mk('a', 100, 100)]);
    act(() => rt().select(['a']));
    ptr(root, 'pointerDown', 302, 160);
    expect(rt().getState().pressed).toEqual({ kind: 'item', id: 'a', zone: 'e' });
    ptr(root, 'pointerMove', 330, 160);
    expect(rt().getState().phase).toBe('resize');
    expect(rt().getState().pressed).toMatchObject({ zone: 'e' });
    ptr(root, 'pointerUp', 330, 160);
    expect(rt().getState().pressed).toBeNull();

    ptr(root, 'pointerDown', 301, 221);
    expect(rt().getState().pressed).toMatchObject({ kind: 'item', id: 'a', zone: 'se' });
    ptr(root, 'pointerUp', 301, 221);
  });

  it('empty canvas (marquee) sets no pressed', () => {
    const { rt, root } = setup([mk('a', 100, 100)]);
    ptr(root, 'pointerDown', 20, 20);
    expect(rt().getState().pressed).toBeNull();
    ptr(root, 'pointerMove', 60, 60);
    expect(rt().getState().phase).toBe('band');
    ptr(root, 'pointerUp', 60, 60);
  });

  it('a pan-mode drag on the empty board sets phase "pan" and no pressed (D-96)', () => {
    const store = createMemoryStore([mk('a', 100, 100)]);
    const ref = createRef<BoardRuntime>();
    const u = render(
      <Board ref={ref} store={store} widgets={[W]} defaultCamera={{ x: 0, y: 0, z: 1 }} dragMode="pan" />,
    );
    const root = u.container.querySelector('[data-jk="board"]') as HTMLElement;
    ptr(root, 'pointerDown', 20, 20);
    expect(ref.current!.getState()).toMatchObject({ phase: 'pan', pressed: null });
    ptr(root, 'pointerMove', 60, 60);
    ptr(root, 'pointerUp', 60, 60);
    expect(ref.current!.getState().phase).toBe('idle');
  });

  it('a seam press under Cmd keeps meta in the modifiers, so the overlay draws the open lock (D-123)', () => {
    const store = createMemoryStore([
      { ...mk('a', 0, 0), w: 240, glue: { g: 'g', ax: 'row' } },
      { ...mk('b', 248, 0), w: 240, glue: { g: 'g', ax: 'row' } },
    ]);
    const ref = createRef<BoardRuntime>();
    const u = render(<Board ref={ref} store={store} widgets={[W]} defaultCamera={{ x: 0, y: 0, z: 1 }} />);
    const root = u.container.querySelector('[data-jk="board"]') as HTMLElement;
    fireEvent.pointerDown(root, { clientX: 244, clientY: 60, pointerId: 1, button: 0, buttons: 1, metaKey: true });
    expect(ref.current!.getState().pressed).toMatchObject({ kind: 'seam', a: 'a', b: 'b' });
    fireEvent.pointerMove(root, { clientX: 264, clientY: 60, pointerId: 1, buttons: 1, metaKey: true });
    expect(ref.current!.getState()).toMatchObject({ phase: 'split', modifiers: { meta: true } });
    fireEvent.pointerUp(root, { clientX: 264, clientY: 60, pointerId: 1, buttons: 0, metaKey: true });
  });

  it('Esc cancels: pressed cleared, nothing written', () => {
    const { rt, root, store } = setup([mk('a', 100, 100)]);
    ptr(root, 'pointerDown', 150, 150);
    ptr(root, 'pointerMove', 180, 180);
    ptr(root, 'pointerMove', 220, 220);
    fireEvent.keyDown(root, { key: 'Escape', code: 'Escape' });
    expect(rt().getState().pressed).toBeNull();
    expect(rt().getState().phase).toBe('idle');
    expect(store.getItem('a')!.x).toBe(100);
  });

  it('hover sets phase "hover" and the hit', async () => {
    const { rt, root } = setup([mk('a', 100, 100)]);
    ptr(root, 'pointerMove', 150, 150);
    await act(() => new Promise((r) => setTimeout(r, 40)));
    expect(rt().getState().hover).toMatchObject({ kind: 'item', id: 'a', zone: 'body' });
    expect(rt().getState().phase).toBe('hover');
  });

  it('a join preview shrinks and tilts the carried card once (body CSS only), as the state tells the overlay', () => {
    const { rt, root, el } = setup([mk('a', 100, 100), mk('b', 400, 100)]);
    ptr(root, 'pointerDown', 450, 150);
    // pull b next to a's right edge
    for (const x of [440, 420, 400, 380, 360, 340, 330]) ptr(root, 'pointerMove', x, 150);
    const st = rt().getState();
    expect(st.intent?.kind).toBe('join');
    expect(el('b').hasAttribute('data-lifted')).toBe(true);
    // what the card gets in all: the wrapper's transform times the body's (lab-look.css under html.jk-joining)
    const wrap = fxIn(el('b').style.transform);
    const body = bodyFx('jk-joining');
    expect(wrap.s * body.s).toBeCloseTo(0.85, 3);
    expect(wrap.tilt + body.tilt).toBeCloseTo(-1.5, 3);
    expect(wrap).toEqual({ s: 1, tilt: 0 });
    expect(st.heldFx).toMatchObject({ kind: 'join', s: 0.85, tilt: -1.5, ids: ['b'] });
    ptr(root, 'pointerUp', 330, 150);
    expect(el('b').style.transform).not.toContain('scale');
    expect(rt().getState().heldFx ?? null).toBeNull();
    expect(document.documentElement.classList.contains('jk-joining')).toBe(false);
  });
});

/** Scale and tilt in an inline transform (`scale(s)`, `rotate(deg)`; 1 and 0 when absent). */
function fxIn(t: string): { s: number; tilt: number } {
  const s = /scale\(([-\d.]+)\)/.exec(t);
  const r = /rotate\(([-\d.]+)deg\)/.exec(t);
  return { s: s ? Number(s[1]) : 1, tilt: r ? Number(r[1]) : 0 };
}
/** The body transform lab-look.css gives a lifted card under `html.<flag>`, its var()s read from the html element. */
function bodyFx(flag: string): { s: number; tilt: number } {
  const css = readFileSync(resolve(import.meta.dirname, '../../styles/lab-look.css'), 'utf8');
  const rule = new RegExp(
    `html\\.${flag} \\[data-jk='board'\\] \\[data-lifted\\] > \\[data-jk-part='body'\\] \\{([^}]*)\\}`,
  ).exec(css);
  if (!rule || !document.documentElement.classList.contains(flag)) return { s: 1, tilt: 0 };
  const hs = document.documentElement.style;
  const t = rule[1]!.replace(/var\((--[\w-]+),\s*([^)]+)\)/g, (_, k: string, d: string) =>
    (hs.getPropertyValue(k) || d).trim(),
  );
  return fxIn(t);
}

describe('overlay fallbacks', () => {
  it('no selection or focus outline while an overlay is registered', () => {
    const { rt, el } = setup([mk('a', 100, 100)]);
    act(() => rt().focusItem!('a'));
    expect(el('a').style.outline).toContain('solid');
    let off: () => void = () => {};
    act(() => {
      off = rt().registerOverlay!();
    });
    expect(rt().getState().overlay).toBe(true);
    expect(el('a').style.outline).not.toContain('solid');
    act(() => off());
    expect(el('a').style.outline).toContain('solid');
  });
});
