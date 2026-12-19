import { afterEach, describe, expect, it } from 'vitest';
import type { Item } from '../../core/types';
import { createFakeRuntime } from './fakeRuntime';
import { driveFakeRuntime, resizeBox } from './driver';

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

describe('createFakeRuntime', () => {
  it('hitTest finds sides, corners and the body through the camera', () => {
    const rt = createFakeRuntime({ items: [card('a', 0, 0, 200, 300)], camera: { x: 100, y: 50, z: 0.5 } });
    // screen box: 100..200 x 50..200 (the 44 px corner zones cover the ends)
    expect(rt.hitTest({ x: 150, y: 125 })).toEqual({ kind: 'item', id: 'a', zone: 'body' });
    expect(rt.hitTest({ x: 204, y: 125 })).toMatchObject({ kind: 'item', id: 'a', zone: 'e' });
    expect(rt.hitTest({ x: 203, y: 203 })).toMatchObject({ kind: 'item', id: 'a', zone: 'se', corner: 'se' });
    expect(rt.hitTest({ x: 400, y: 400 })).toBeNull();
  });
  it('hitTest finds docked windows first, in screen space', () => {
    const rt = createFakeRuntime({
      items: [
        card('a', 0, 0, 400, 400),
        card('k', 10, 10, 100, 200, { dock: { side: 'left', col: 0, row: 0, w: 100 } }),
      ],
    });
    expect(rt.hitTest({ x: 50, y: 100 })).toEqual({ kind: 'dock', id: 'k', zone: 'body' });
    expect(rt.hitTest({ x: 112, y: 100 })).toEqual({ kind: 'dock', id: 'k', zone: 'e' });
  });
  it('hitTest finds the seam between linked cards', () => {
    const rt = createFakeRuntime({
      items: [
        card('a', 0, 0, 100, 80, { glue: { g: 'g', ax: 'row' } }),
        card('b', 108, 0, 100, 80, { glue: { g: 'g', ax: 'row' } }),
      ],
    });
    expect(rt.hitTest({ x: 104, y: 40 })).toMatchObject({ kind: 'seam', a: 'a', b: 'b', axis: 'row' });
  });
  it('boxOf prefers the transient box; canvasOrder and dockedIds split docked items out', () => {
    const rt = createFakeRuntime({
      items: [card('a', 0, 0, 10, 10), card('k', 0, 0, 10, 10, { dock: { side: 'right', col: 0, row: 0, w: 10 } })],
    });
    rt.setState({ boxes: { a: { x: 5, y: 5, w: 10, h: 10 } } });
    expect(rt.boxOf('a')!.x).toBe(5);
    expect(rt.canvasOrder()).toEqual(['a']);
    expect(rt.dockedIds('right')).toEqual(['k']);
    expect(rt.dockedIds('left')).toEqual([]);
  });
  it('actions are recorded, not applied', () => {
    const rt = createFakeRuntime({ items: [card('a', 0, 0, 10, 10)] });
    rt.link(['a']);
    rt.dock('a', 'left');
    expect(rt.calls.map((c) => c.name)).toEqual(['link', 'dock']);
    expect(rt.store.getItem('a')!.dock).toBeUndefined();
  });
  it('registerOverlay counts and its undo runs once', () => {
    const rt = createFakeRuntime({ items: [] });
    const off = rt.registerOverlay!();
    expect(rt.overlays).toBe(1);
    off();
    off();
    expect(rt.overlays).toBe(0);
  });
});

describe('resizeBox', () => {
  it('grows from east and south, moves the origin from west and north, keeps the minimum', () => {
    const b = { x: 0, y: 0, w: 100, h: 100 };
    expect(resizeBox(b, 'se', 10, 20)).toEqual({ x: 0, y: 0, w: 110, h: 120 });
    expect(resizeBox(b, 'nw', 10, 20)).toEqual({ x: 10, y: 20, w: 90, h: 80 });
    expect(resizeBox(b, 'w', 90, 0, { w: 40, h: 40 })).toEqual({ x: 60, y: 0, w: 40, h: 100 });
  });
});

describe('driveFakeRuntime', () => {
  let off: (() => void) | null = null;
  afterEach(() => {
    off?.();
    off = null;
    document.body.replaceChildren();
  });
  const setup = () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const rt = createFakeRuntime({ items: [card('a', 0, 0, 200, 100), card('b', 300, 0, 100, 100)] });
    rt.setRoot(root);
    off = driveFakeRuntime(rt, root);
    const fire = (type: string, x: number, y: number, init: Partial<PointerEventInit> = {}) =>
      root.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0, ...init }));
    return { rt, root, fire };
  };
  it('hover sets the hit and the pointer', () => {
    const { rt, fire } = setup();
    fire('pointermove', 100, 50);
    expect(rt.getState().phase).toBe('hover');
    expect(rt.getState().hover).toEqual({ kind: 'item', id: 'a', zone: 'body' });
    expect(rt.getState().pointer).toEqual({ x: 100, y: 50 });
    fire('pointermove', 600, 500);
    expect(rt.getState().phase).toBe('idle');
  });
  it('press selects and holds; a drag previews then writes on release', () => {
    const { rt, fire } = setup();
    fire('pointerdown', 100, 50);
    expect(rt.getState().phase).toBe('press');
    expect(rt.getState().selection).toEqual(['a']);
    fire('pointermove', 130, 60);
    expect(rt.getState().phase).toBe('drag');
    expect(rt.getState().boxes.a).toMatchObject({ x: 30, y: 10 });
    expect(rt.store.getItem('a')!.x).toBe(0);
    fire('pointerup', 130, 60);
    expect(rt.store.getItem('a')!.x).toBe(30);
    expect(rt.getState().pressed).toBeNull();
  });
  it('a press on a corner resizes; Shift adds to the selection; a press on nothing clears it', () => {
    const { rt, fire } = setup();
    fire('pointerdown', 203, 103);
    expect(rt.getState().phase).toBe('resize');
    fire('pointermove', 223, 113);
    expect(rt.getState().boxes.a).toMatchObject({ w: 220, h: 110 });
    fire('pointerup', 223, 113);
    expect(rt.store.getItem('a')!.w).toBe(220);
    fire('pointerdown', 350, 50, { shiftKey: true });
    fire('pointerup', 350, 50);
    expect(rt.getState().selection).toEqual(['a', 'b']);
    fire('pointerdown', 700, 500);
    expect(rt.getState().selection).toEqual([]);
  });
  it('modifier keys and Escape', () => {
    const { rt } = setup();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Meta', metaKey: true }));
    expect(rt.getState().modifiers.meta).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Meta', metaKey: true }));
    expect(rt.getState().modifiers.meta).toBe(false);
    rt.setState({ selection: ['a'] });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(rt.getState().selection).toEqual([]);
  });
  it('cleanup removes the listeners', () => {
    const { rt, fire } = setup();
    off!();
    off = null;
    fire('pointermove', 100, 50);
    expect(rt.getState().hover).toBeNull();
  });
});
