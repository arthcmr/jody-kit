import { describe, expect, it } from 'vitest';
import type { Item, ResizeCap } from '../types';
import { boardModel } from '../splits/model';
import {
  DOCK_RESIZE,
  containBox,
  dockResizeStep,
  groupResize,
  multiResize,
  resizePatches,
  resizeStep,
  rotateStep,
  type ResizeInput,
} from './index';

const card = (id: string, x: number, y: number, w: number, h: number, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'note',
  x,
  y,
  w,
  h,
  data: {},
  ...extra,
});
const caps: ResizeCap = { min: { w: 100, h: 80 } };
const it0 = card('a', 100, 100, 200, 200);
const step = (over: Partial<ResizeInput>) => resizeStep({ item: it0, zone: 'e', delta: { x: 0, y: 0 }, caps, ...over });

describe('resizeStep per zone', () => {
  it('sides move one edge, the opposite stays', () => {
    expect(step({ zone: 'e', delta: { x: 50, y: 30 } })).toEqual({ x: 100, y: 100, w: 250, h: 200 });
    expect(step({ zone: 'w', delta: { x: 50, y: 30 } })).toEqual({ x: 150, y: 100, w: 150, h: 200 });
    expect(step({ zone: 's', delta: { x: 50, y: 30 } })).toEqual({ x: 100, y: 100, w: 200, h: 230 });
    expect(step({ zone: 'n', delta: { x: 50, y: 30 } })).toEqual({ x: 100, y: 130, w: 200, h: 170 });
  });
  it('corners move two edges', () => {
    expect(step({ zone: 'se', delta: { x: 10, y: 20 } })).toEqual({ x: 100, y: 100, w: 210, h: 220 });
    expect(step({ zone: 'nw', delta: { x: 10, y: 20 } })).toEqual({ x: 110, y: 120, w: 190, h: 180 });
    expect(step({ zone: 'ne', delta: { x: 10, y: 20 } })).toEqual({ x: 100, y: 120, w: 210, h: 180 });
    expect(step({ zone: 'sw', delta: { x: 10, y: 20 } })).toEqual({ x: 110, y: 100, w: 190, h: 220 });
  });
  it('the delta is divided by the zoom', () => {
    expect(step({ zone: 'e', delta: { x: 50, y: 0 }, zoom: 2 }).w).toBe(225);
  });
  it('clamps to the minimum and the maximum', () => {
    expect(step({ zone: 'w', delta: { x: 500, y: 0 } })).toEqual({ x: 200, y: 100, w: 100, h: 200 });
    expect(step({ zone: 'n', delta: { x: 0, y: 500 } })).toEqual({ x: 100, y: 220, w: 200, h: 80 });
    expect(
      step({ zone: 'se', delta: { x: 900, y: 900 }, caps: { min: caps.min, max: { w: 400, h: 300 } } }),
    ).toMatchObject({ w: 400, h: 300 });
  });
  it('caps.sides limits which edges move', () => {
    const c: ResizeCap = { ...caps, sides: ['e', 'w'] };
    expect(step({ zone: 'se', delta: { x: 10, y: 50 }, caps: c })).toEqual({ x: 100, y: 100, w: 210, h: 200 });
    expect(step({ zone: 's', delta: { x: 10, y: 50 }, caps: c })).toEqual({ x: 100, y: 100, w: 200, h: 200 });
  });
});

describe('aspect', () => {
  it('Shift on a corner keeps the proportions, the larger factor wins', () => {
    expect(step({ zone: 'se', delta: { x: 100, y: 20 }, modifiers: { shift: true } })).toEqual({
      x: 100,
      y: 100,
      w: 300,
      h: 300,
    });
    expect(step({ zone: 'nw', delta: { x: -20, y: -100 }, modifiers: { shift: true } })).toEqual({
      x: 0,
      y: 0,
      w: 300,
      h: 300,
    });
  });
  it('Shift on a side does not keep', () => {
    expect(step({ zone: 'e', delta: { x: 100, y: 0 }, modifiers: { shift: true } })).toMatchObject({ w: 300, h: 200 });
  });
  it("caps.aspect 'keep' always keeps, also on a side; clamps scale to the minimum and the maximum", () => {
    const keep: ResizeCap = { min: { w: 0, h: 84 }, aspect: 'keep', max: { w: Infinity, h: 1400 } };
    const s = card('s', 0, 0, 160, 112);
    expect(resizeStep({ item: s, zone: 'e', delta: { x: 160, y: 0 }, caps: keep })).toMatchObject({ w: 320, h: 224 });
    expect(resizeStep({ item: s, zone: 'se', delta: { x: -500, y: -500 }, caps: keep })).toMatchObject({
      w: 120,
      h: 84,
    });
    expect(resizeStep({ item: s, zone: 'se', delta: { x: 50000, y: 0 }, caps: keep })).toMatchObject({
      h: 1400,
      w: 2000,
    });
    expect(
      resizeStep({ item: s, zone: 'se', delta: { x: 50000, y: 0 }, caps: { min: { w: 1, h: 1 }, aspect: 'keep' } }).w,
    ).toBe(20000);
    expect(resizeStep({ item: s, zone: 'n', delta: { x: 0, y: -112 }, caps: keep })).toMatchObject({ w: 320, h: 224 });
    expect(resizeStep({ item: s, zone: 'w', delta: { x: -160, y: 0 }, caps: keep })).toMatchObject({ x: -160, w: 320 });
  });
  it('a folded card never keeps aspect and keeps its stored height', () => {
    const f = card('f', 0, 0, 300, 400, { fold: true });
    const r = resizeStep({ item: f, zone: 'se', delta: { x: 50, y: 50 }, caps, modifiers: { shift: true } });
    expect(r.w).toBe(350);
    expect(r.h).toBe(400);
  });
});

describe('Option from the centre', () => {
  it('both sides move, twice the delta', () => {
    expect(step({ zone: 'e', delta: { x: 20, y: 0 }, modifiers: { alt: true } })).toEqual({
      x: 80,
      y: 100,
      w: 240,
      h: 200,
    });
    expect(step({ zone: 'se', delta: { x: 20, y: 10 }, modifiers: { alt: true } })).toEqual({
      x: 80,
      y: 90,
      w: 240,
      h: 220,
    });
  });
  it('not on linked cards', () => {
    const l = { ...it0, glue: { g: 'g', ax: 'row' as const } };
    expect(resizeStep({ item: l, zone: 'e', delta: { x: 20, y: 0 }, caps, modifiers: { alt: true } })).toMatchObject({
      x: 100,
      w: 220,
    });
    expect(step({ zone: 'e', delta: { x: 20, y: 0 }, modifiers: { alt: true }, linked: true })).toMatchObject({
      x: 100,
      w: 220,
    });
  });
});

describe('rotated items', () => {
  it('the delta is turned into the card frame and the opposite edge stays put', () => {
    const r = card('r', 0, 0, 200, 100, { rot: 90 });
    // turned 90deg: the card's own +x points down the screen
    const out = resizeStep({ item: r, zone: 'e', delta: { x: 0, y: 40 }, caps });
    expect(out.w).toBe(240);
    expect(out.h).toBe(100);
    expect(out.rot).toBe(90);
    // the centre moves 20 down the screen; x stays
    expect(out.x).toBe(-20);
    expect(out.y).toBe(20);
    // a pointer move across the turned edge does nothing
    expect(resizeStep({ item: r, zone: 'e', delta: { x: 40, y: 0 }, caps }).w).toBe(200);
  });
  it('no snapper, contain or stops on a turned card', () => {
    const r = card('r', 0, 0, 200, 100, { rot: 30 });
    const snapper = { size: () => ({ dw: 50, dh: 0 }) };
    const stops = [{ x: 210, y: 0, w: 10, h: 100, g: 0 }];
    expect(
      resizeStep({
        item: r,
        zone: 'e',
        delta: { x: 0, y: 0 },
        caps,
        snapper,
        stops,
        contain: { x0: 0, y0: 0, x1: 500, y1: 500 },
      }).w,
    ).toBe(200);
  });
});

describe('snapper, contain, stops', () => {
  it('the snapper adjusts moving edges; Cmd passes free to it', () => {
    const calls: unknown[] = [];
    const snapper = {
      size: (_b: unknown, sides: unknown, free: boolean) => {
        calls.push([sides, free]);
        return free ? { dw: 0, dh: 0 } : { dw: 3, dh: -2 };
      },
    };
    expect(step({ zone: 'se', delta: { x: 10, y: 10 }, snapper })).toMatchObject({ w: 213, h: 208 });
    expect(step({ zone: 'se', delta: { x: 10, y: 10 }, snapper, modifiers: { meta: true } })).toMatchObject({
      w: 210,
      h: 210,
    });
    expect(calls[0]).toEqual([{ x: 'right', y: 'bottom' }, false]);
    step({ zone: 'nw', delta: { x: 0, y: 0 }, snapper });
    expect(calls[2]).toEqual([{ x: 'left', y: 'top' }, false]);
    expect(step({ zone: 'e', delta: { x: 10, y: 0 }, snapper, modifiers: { alt: true } }).w).toBe(220);
  });
  it('with aspect kept, the snap scales both', () => {
    const w = { size: () => ({ dw: 10, dh: 0 }) };
    expect(step({ zone: 'se', delta: { x: 0, y: 0 }, snapper: w, modifiers: { shift: true } })).toMatchObject({
      w: 210,
      h: 210,
    });
    const h = { size: () => ({ dw: 0, dh: 10 }) };
    expect(step({ zone: 'se', delta: { x: 0, y: 0 }, snapper: h, modifiers: { shift: true } })).toMatchObject({
      w: 210,
      h: 210,
    });
    const none = { size: () => ({ dw: 0, dh: 0 }) };
    expect(step({ zone: 'se', delta: { x: 0, y: 0 }, snapper: none, modifiers: { shift: true } })).toMatchObject({
      w: 200,
    });
    const folded = card('f', 0, 0, 200, 200, { fold: true });
    const seen: unknown[] = [];
    resizeStep({
      item: folded,
      zone: 's',
      delta: { x: 0, y: 0 },
      caps,
      snapper: { size: (_b, s) => (seen.push(s), { dw: 0, dh: 0 }) },
    });
    expect(seen[0]).toEqual({ x: null, y: null });
  });
  it('contain keeps a container around its contents', () => {
    const contain = containBox([{ x: 150, y: 150, w: 100, h: 100 }])!;
    expect(contain).toEqual({ x0: 126, y0: 126, x1: 274, y1: 274 });
    expect(containBox([])).toBeNull();
    expect(step({ zone: 'w', delta: { x: 90, y: 0 }, contain })).toMatchObject({ x: 126, w: 174 });
    expect(step({ zone: 'e', delta: { x: -90, y: 0 }, contain })).toMatchObject({ w: 174 });
    expect(step({ zone: 'n', delta: { x: 0, y: 90 }, contain })).toMatchObject({ y: 126, h: 174 });
    expect(step({ zone: 's', delta: { x: 0, y: -90 }, contain })).toMatchObject({ h: 174 });
  });
  it('stops at the next card unless Cmd or from the centre', () => {
    const stops = [{ x: 400, y: 100, w: 100, h: 100, g: 24 }];
    expect(step({ zone: 'e', delta: { x: 200, y: 0 }, stops }).w).toBe(276);
    expect(step({ zone: 'e', delta: { x: 200, y: 0 }, stops, modifiers: { meta: true } }).w).toBe(400);
  });
  it('marks sized.h when the height follows content', () => {
    const c: ResizeCap = { ...caps, autoHeight: true };
    expect(step({ zone: 's', delta: { x: 0, y: 10 }, caps: c }).sized).toEqual({ h: true });
    expect(step({ zone: 'e', delta: { x: 10, y: 0 }, caps: c }).sized).toBeUndefined();
  });
});

describe('multiResize', () => {
  const others = [
    { item: card('b', 400, 100, 150, 100), min: { w: 100, h: 80 }, autoHeight: true },
    { item: card('c', 0, 400, 150, 0), min: { w: 100, h: 80 } },
  ];
  it('every selected item takes the same change from the same side', () => {
    const out = multiResize({ item: it0, zone: 'se', delta: { x: 30, y: 20 }, caps }, others);
    expect(out.a).toEqual({ x: 100, y: 100, w: 230, h: 220 });
    expect(out.b).toEqual({ x: 400, y: 100, w: 180, h: 120, sized: { h: true } });
    expect(out.c).toEqual({ x: 0, w: 180 });
    const nw = multiResize({ item: it0, zone: 'nw', delta: { x: -30, y: -20 }, caps }, others);
    expect(nw.b).toMatchObject({ x: 370, y: 80 });
    const alt = multiResize({ item: it0, zone: 'e', delta: { x: 30, y: 0 }, caps, modifiers: { alt: true } }, others);
    expect(alt.b).toMatchObject({ x: 370, w: 210 });
    const altS = multiResize({ item: it0, zone: 's', delta: { x: 0, y: 30 }, caps, modifiers: { alt: true } }, others);
    expect(altS.b).toMatchObject({ y: 70, h: 160 });
    expect(multiResize({ item: it0, zone: 'e', delta: { x: 0, y: 0 }, caps }, others).b).toBeUndefined();
  });
  it('the first item to reach a card stops them all; Cmd passes', () => {
    const blocked = [
      {
        item: card('b', 400, 100, 150, 100),
        min: { w: 100, h: 80 },
        stops: [{ x: 600, y: 100, w: 50, h: 300, g: 24 }],
      },
    ];
    expect(multiResize({ item: it0, zone: 'se', delta: { x: 100, y: 100 }, caps }, blocked).a).toMatchObject({
      w: 226,
      h: 300,
    });
    const below = [
      {
        item: card('b', 400, 100, 150, 100),
        min: { w: 100, h: 80 },
        stops: [{ x: 400, y: 250, w: 150, h: 50, g: 24 }],
      },
    ];
    expect(multiResize({ item: it0, zone: 's', delta: { x: 0, y: 100 }, caps }, below).a).toMatchObject({ h: 226 });
    expect(
      multiResize({ item: it0, zone: 'se', delta: { x: 100, y: 100 }, caps, modifiers: { meta: true } }, blocked).a,
    ).toMatchObject({ w: 300 });
    const noStops = [{ item: card('b', 400, 100, 150, 100), min: { w: 100, h: 80 }, stops: null }];
    expect(multiResize({ item: it0, zone: 'e', delta: { x: 100, y: 0 }, caps }, noStops).a.w).toBe(300);
  });
  it('a folded lead passes no height change', () => {
    const f = card('f', 0, 0, 200, 300, { fold: true });
    const out = multiResize({ item: f, zone: 'se', delta: { x: 20, y: 20 }, caps }, others);
    expect(out.b).toEqual({ x: 400, w: 170 });
  });
});

describe('groupResize', () => {
  it('a row shares the height; the card across keeps the row length', () => {
    const items = [
      card('a', 0, 0, 300, 200, { glue: { g: 'g', ax: 'row' } }),
      card('b', 308, 0, 300, 200, { glue: { g: 'g', ax: 'row' } }),
      card('x', 0, 208, 608, 100, { glue: { g: 'g', ax: 'row', cross: true } }),
    ];
    const m = boardModel(items);
    const out = resizePatches({ item: items[0], zone: 's', delta: { x: 0, y: 40 }, caps }, { model: m });
    expect(out.a).toMatchObject({ h: 240 });
    expect(out.b).toMatchObject({ y: 0, h: 240 });
    expect(out.x).toMatchObject({ y: 248, w: 608 });
    const e = resizePatches({ item: items[1], zone: 'e', delta: { x: 40, y: 0 }, caps }, { model: m });
    expect(e.x).toMatchObject({ w: 648 });
  });
  it('a column shares the width', () => {
    const items = [
      card('a', 0, 0, 300, 200, { glue: { g: 'g', ax: 'col' } }),
      card('b', 0, 208, 300, 200, { glue: { g: 'g', ax: 'col' } }),
    ];
    const out = resizePatches(
      { item: items[1], zone: 'w', delta: { x: -40, y: 0 }, caps },
      { model: boardModel(items) },
    );
    expect(out.a).toEqual({ x: -40, w: 340 });
    expect(out.b).toMatchObject({ x: -40, w: 340 });
  });
  it('sizing the ends of a card across a row moves the end cards with it', () => {
    const items = [
      card('a', 0, 0, 300, 200, { glue: { g: 'g', ax: 'row' } }),
      card('b', 308, 0, 300, 200, { glue: { g: 'g', ax: 'row' } }),
      card('x', 0, 208, 608, 100, { glue: { g: 'g', ax: 'row', cross: true } }),
    ];
    const m = boardModel(items);
    const e = resizePatches({ item: items[2], zone: 'e', delta: { x: 50, y: 0 }, caps }, { model: m });
    expect(e.x).toMatchObject({ x: 0, w: 658 });
    expect(e.b).toEqual({ w: 350 });
    const w = resizePatches({ item: items[2], zone: 'w', delta: { x: 500, y: 0 }, caps }, { model: m });
    expect(w.a).toEqual({ x: 140, w: 160 }); // a stops at MIN_W
    expect(w.x).toMatchObject({ x: 140, w: 468 });
    expect(resizePatches({ item: items[2], zone: 's', delta: { x: 0, y: 20 }, caps }, { model: m }).x).toMatchObject({
      h: 120,
    });
  });
  it('sizing the ends of a card beside a column moves the end cards with it', () => {
    const items = [
      card('a', 0, 0, 300, 200, { glue: { g: 'g', ax: 'col' } }),
      card('b', 0, 208, 300, 200, { glue: { g: 'g', ax: 'col' }, type: 'conn' }),
      card('e', 308, 0, 100, 408, { glue: { g: 'g', ax: 'col', cross: true } }),
    ];
    const m = boardModel(items, { autoHeight: (o) => o.type === 'conn' });
    const s = resizePatches({ item: items[2], zone: 's', delta: { x: 0, y: 30 }, caps }, { model: m });
    expect(s.e).toMatchObject({ y: 0, h: 438 });
    expect(s.b).toEqual({ h: 230, sized: { h: true } });
    const n = resizePatches({ item: items[2], zone: 'n', delta: { x: 0, y: 30 }, caps }, { model: m });
    expect(n.a).toEqual({ y: 30, h: 170 });
    expect(n.b).toBeUndefined();
    expect(n.e).toMatchObject({ y: 30, h: 378 });
  });
  it('an unlinked item or no model: just the item', () => {
    expect(resizePatches({ item: it0, zone: 'e', delta: { x: 10, y: 0 }, caps })).toEqual({
      a: { x: 100, y: 100, w: 210, h: 200 },
    });
    expect(groupResize(boardModel([]), 'zz', it0, { x: 0, y: 0, w: 1, h: 1 })).toEqual({
      lead: { x: 0, y: 0, w: 1, h: 1 },
      more: null,
    });
    expect(
      resizePatches(
        { item: it0, zone: 'e', delta: { x: 10, y: 0 }, caps },
        { others: [{ item: card('b', 0, 0, 100, 100), min: caps.min }] },
      ).b,
    ).toEqual({ x: 0, w: 110 });
  });
});

describe('rotateStep', () => {
  const c = { x: 0, y: 0 };
  it('turns by the pointer angle around the centre', () => {
    expect(rotateStep({ rot: 0, center: c, from: { x: 100, y: 0 }, to: { x: 0, y: 100 } })).toBe(90);
    expect(rotateStep({ rot: 10, center: c, from: { x: 100, y: 0 }, to: { x: 100, y: 10 } })).toBeCloseTo(15.7, 1);
  });
  it('Shift snaps to 15 degrees; wraps to [-180, 180)', () => {
    expect(rotateStep({ rot: 0, center: c, from: { x: 100, y: 0 }, to: { x: 100, y: 40 }, shift: true })).toBe(15);
    expect(
      rotateStep({ rot: 0, center: c, from: { x: 100, y: 0 }, to: { x: 100, y: 40 }, shift: true, snapDeg: 45 }),
    ).toBe(0);
    expect(rotateStep({ rot: 170, center: c, from: { x: 100, y: 0 }, to: { x: 0, y: 100 } })).toBe(-100);
    expect(rotateStep({ rot: 0, center: c, from: { x: 100, y: 0 }, to: { x: -100, y: 0 } })).toBe(-180);
  });
});

describe('dockResizeStep', () => {
  const dock = { side: 'left' as const, col: 0, row: 0, w: 420 };
  it('inner edge sets the width (260..560), bottom the height (>= 120)', () => {
    expect(dockResizeStep({ dock, zone: 'e', start: { w: 420, h: 300 }, delta: { x: 50, y: 0 } })).toEqual({
      ...dock,
      w: 470,
    });
    expect(dockResizeStep({ dock, zone: 'e', start: { w: 420, h: 300 }, delta: { x: 500, y: 0 } }).w).toBe(
      DOCK_RESIZE.maxW,
    );
    expect(dockResizeStep({ dock, zone: 'w', start: { w: 420, h: 300 }, delta: { x: 500, y: 0 } }).w).toBe(260);
    expect(dockResizeStep({ dock, zone: 'e', start: { w: 420, h: 300 }, delta: { x: 500, y: 0 }, maxW: 640 }).w).toBe(
      640,
    );
    expect(dockResizeStep({ dock, zone: 'se', start: { w: 420, h: 300 }, delta: { x: 0, y: -500 } })).toEqual({
      ...dock,
      w: 420,
      h: 120,
    });
    expect(dockResizeStep({ dock, zone: 'n', start: { w: 420, h: 300 }, delta: { x: 0, y: 50 } })).toEqual(dock);
  });
});
