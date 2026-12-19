import { describe, expect, it } from 'vitest';
import {
  SET_BIG,
  SET_FOLD,
  SET_MID,
  SET_SECTION,
  SET_STICKY,
  bezierAt,
  cornerOn,
  figCorner,
  figSet,
  fitSize,
  fromLocal,
  gapAt,
  geoOf,
  groupRing,
  handleTarget,
  linePath,
  num,
  numOr,
  numQ,
  offRect,
  parseBezier,
  roomOf,
  roundN,
  rr,
  selOffset,
  selWid,
  sqEase,
  strokeOf,
  toLocal,
  unionGeo,
  zoomK,
  type HandleCtx,
  type LookBag,
} from './geometry';

const ctx = (look: LookBag = {}, zoom = 1, kv: Record<string, number> = {}): HandleCtx => ({
  look,
  zoom,
  kv: (k) => kv[k] ?? 0,
});
const card = (l = 0, t = 0, w = 200, h = 140, o: Partial<Parameters<typeof geoOf>[6]> = {}) =>
  geoOf('a', 'card', l, t, w, h, { R: 24, z: 1, ...o });

describe('look readers', () => {
  it('num reads numbers and strings, falls back on missing or bad values', () => {
    expect(num({ a: 3 }, 'a')).toBe(3);
    expect(num({ a: '4.5' }, 'a')).toBe(4.5);
    expect(num({ a: 'x' }, 'a', 7)).toBe(7);
    expect(num({}, 'a', 2)).toBe(2);
    expect(num({ a: '' }, 'a', 2)).toBe(2);
  });
  it('numOr treats 0 as missing, numQ only a missing key', () => {
    expect(numOr({ a: 0 }, 'a', 5)).toBe(5);
    expect(numQ({ a: 0 }, 'a', 5)).toBe(0);
    expect(numQ({}, 'a', 5)).toBe(5);
  });
  it('parseBezier reads the CSS form and arrays', () => {
    expect(parseBezier('cubic-bezier(0.2, 0.8, 0.2, 1)')).toEqual([0.2, 0.8, 0.2, 1]);
    expect(parseBezier([0, 0, 1, 1])).toEqual([0, 0, 1, 1]);
    expect(parseBezier('ease')).toBeNull();
    expect(parseBezier(3)).toBeNull();
  });
});

describe('frames', () => {
  it('toLocal and fromLocal invert each other on a leaning card', () => {
    const g = { cx: 100, cy: 50, tilt: 30 };
    const l = toLocal(g, 140, 90);
    const back = fromLocal(g, l.x, l.y);
    expect(back.x).toBeCloseTo(140, 9);
    expect(back.y).toBeCloseTo(90, 9);
  });
  it('geoOf derives the edges and the middle', () => {
    const g = card(10, 20, 100, 60);
    expect([g.l, g.t, g.r, g.b, g.cx, g.cy]).toEqual([10, 20, 110, 80, 60, 50]);
    expect(g.N).toBe(4);
    expect(g.tilt).toBe(0);
  });
});

describe('path builders', () => {
  it('rr clamps the radius to half the short side and closes', () => {
    const d = rr(0, 0, 40, 20, 50);
    expect(d.startsWith('M10 0')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
  });
  it('linePath centres a bar on (cx, cy), vertical or horizontal', () => {
    const v = linePath(100, 50, 40, 4, true, {});
    const h = linePath(100, 50, 40, 4, false, {});
    expect(v).toMatch(/^M98 32Q/);
    expect(h).toMatch(/^M82 48Q/);
    expect(v.endsWith('Z')).toBe(true);
  });
  it('linePath tapers the ends with prof taper', () => {
    const plain = linePath(0, 0, 40, 4, false, {});
    const taper = linePath(0, 0, 40, 4, false, { prof: 'taper', taper: 35 });
    expect(taper).not.toBe(plain);
  });
  it('offRect pushes the outline out by o and closes', () => {
    const d = offRect(card(0, 0, 100, 100), 3);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    const xs = [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => +m[1]!);
    expect(Math.min(...xs)).toBeCloseTo(-3, 1);
    expect(Math.max(...xs)).toBeCloseTo(103, 1);
  });
  it('roundN maps 100% to a circle and 0% to near square', () => {
    expect(roundN(100)).toBe(2);
    expect(roundN(0)).toBe(10);
    expect(roundN(250)).toBe(2);
  });
});

describe('scaling', () => {
  it('zoomK is 1 at or above the tuned zoom and has a floor below it', () => {
    expect(zoomK(ctx({}, 1.5), 'zDist')).toBe(1);
    expect(zoomK(ctx({ zDist: 1, zDistMin: 0.3 }, 0.75), 'zDist')).toBeCloseTo(0.5);
    expect(zoomK(ctx({ zDist: 1, zDistMin: 0.3 }, 0.1), 'zDist')).toBeCloseTo(0.3);
  });
  it('fitSize is 1 unless handleFit is on, and shrinks small cards', () => {
    expect(fitSize(card(0, 0, 40, 40), ctx())).toBe(1);
    const k = fitSize(card(0, 0, 60, 60), ctx({ handleFit: true, fitRef: 200, fitMin: 0.4 }, 1.5));
    expect(k).toBeCloseTo(0.4);
    expect(fitSize(card(0, 0, 60, 60, { dock: true }), ctx({ handleFit: true }))).toBe(1);
  });
  it('selWid prefers selStroke; selOffset hugs in style 1 and adds the gap in style 2', () => {
    expect(selWid(ctx({ selStroke: 3 }))).toBe(3);
    expect(selWid(ctx({}, 1, { selW: 4 }))).toBe(4);
    expect(selOffset(ctx({ selStroke: 4, selStyle: '1' }))).toBe(2);
    expect(selOffset(ctx({ selStroke: 4, selStyle: '2' }, 1, { selGap: 3.5 }))).toBe(5.5);
  });
});

describe('room', () => {
  it('roomOf measures free space to the cards around; off without handleRoom', () => {
    const g = card(100, 100, 100, 100);
    const others = [
      { l: 210, t: 120, r: 300, b: 180 },
      { l: 120, t: 0, r: 180, b: 90 },
    ];
    expect(roomOf(g, others, ctx()).e).toBe(Infinity);
    const r = roomOf(g, others, ctx({ handleRoom: true }));
    expect(r.e).toBe(10);
    expect(r.n).toBe(10);
    expect(r.w).toBe(Infinity);
  });
  it('gapAt pulls a handle in when a card is close', () => {
    const g = card(100, 100, 100, 100);
    const c = ctx({ handleRoom: true, roomPct: 30 }, 1.5, { thick: 4 });
    const room = { n: Infinity, s: Infinity, e: 10, w: Infinity };
    expect(gapAt(g, 'w', 8, room, c)).toBe(8);
    expect(gapAt(g, 'e', 8, room, c)).toBeCloseTo(3);
    expect(gapAt(g, 'ne', 8, room, c)).toBeCloseTo(3);
  });
});

describe('corners', () => {
  it('figSet picks the declared set (caps.handles.set), never the type; a card by size: folded or short, big, mid', () => {
    expect(figSet(card(0, 0, 200, 140, { set: 'sticky' }), ctx())).toBe(SET_STICKY);
    expect(figSet(card(0, 0, 600, 400, { set: 'section' }), ctx({ cornerLook: 'auto', bigCard: 300 }))).toBe(
      SET_SECTION,
    );
    expect(figSet(card(0, 0, 600, 400, { set: 'fold' }), ctx())).toBe(SET_FOLD);
    expect(figSet(card(0, 0, 600, 400, { set: 'card' }), ctx({ cornerLook: 'auto', bigCard: 300 }))).toBe(SET_BIG);
    // a type name alone no longer picks a set
    expect(figSet({ ...card(), type: 'sticky' }, ctx())).toBe(SET_MID);
    expect(figSet(card(0, 0, 200, 140, { collapsed: true }), ctx())).toBe(SET_FOLD);
    expect(figSet(card(0, 0, 60, 60), ctx({ foldShort: 80 }))).toBe(SET_FOLD);
    expect(figSet(card(0, 0, 600, 400), ctx({ cornerLook: 'auto', bigCard: 300 }))).toBe(SET_BIG);
    expect(figSet(card(), ctx())).toBe(SET_MID);
  });
  it('figCorner starts on the outside of the corner and trim draws only the middle', () => {
    const c = ctx({ mGap: 6, mExt: 10 }, 1.5);
    const full = figCorner(card(0, 0, 200, 140), 'nw', c);
    const half = figCorner(card(0, 0, 200, 140), 'nw', c, 0, 0.5);
    expect(full.split('L').length).toBe(49);
    expect(half.split('L').length).toBeLessThan(full.split('L').length);
    // from the top leg (y on the gap line, 6 out) round to the left leg (x on the gap line)
    const pts = full
      .slice(1)
      .split('L')
      .map((p) => p.split(' ').map(Number));
    expect(pts[0]![1]).toBeCloseTo(-6);
    expect(pts[0]![0]).toBeGreaterThan(0);
    expect(pts.at(-1)![0]).toBeCloseTo(-6);
    expect(pts.at(-1)![1]).toBeGreaterThan(0);
  });
  it('the section set (D-120) reads aGap / aExt / aRound and their held values', () => {
    const look = { aGap: 22, aExt: -23.5, aRound: 100, aGapHeld: 3, aExtHeld: -5.5, aRoundHeld: 100, mGap: 0 };
    const sec = card(0, 0, 400, 300, { set: 'section' });
    const firstY = (d: string) => +d.slice(1).split('L')[0]!.split(' ')[1]!;
    // grey: 22 out from the top (fit 1, zoom past the tuned zoom)
    expect(firstY(figCorner(sec, 'nw', ctx(look, 1.5)))).toBeCloseTo(-22);
    expect(firstY(figCorner(sec, 'nw', ctx(look, 1.5), 1))).toBeCloseTo(-3);
    // a card with the same look and no set uses the mid set (mGap 0)
    expect(firstY(figCorner(card(0, 0, 400, 300), 'nw', ctx(look, 1.5)))).toBeCloseTo(0);
  });
  it('strokeOf: the section set scales with the fit like the big set; the others follow the zoom', () => {
    const look = { handleFit: true, fitRef: 400, fitMin: 0.65, aWid: 4, aWidHeld: 5, mWid: 4, zStroke: 0.3 };
    const small = card(0, 0, 100, 100, { set: 'section' });
    const c = ctx(look, 1.5);
    expect(strokeOf('a', 0, c, small)).toBeCloseTo(4 * 0.65);
    expect(strokeOf('b', 0, c, small)).toBeCloseTo(strokeOf('a', 0, c, small));
    expect(strokeOf('a', 1, c, small)).toBeCloseTo(5 * 0.65);
    expect(strokeOf('m', 0, c, small)).toBe(4);
    expect(strokeOf('a', 0, c)).toBe(4);
  });
  it('figCorner closes onto the card as held goes to 1', () => {
    const c = ctx({ mGap: 6, mGapHeld: 0 }, 1.5);
    const out = figCorner(card(), 'se', c, 0);
    const held = figCorner(card(), 'se', c, 1);
    const firstY = (d: string) => +d.slice(1).split('L')[0]!.split(' ')[1]!;
    expect(firstY(out)).toBeCloseTo(146);
    expect(firstY(held)).toBeCloseTo(140);
  });
});

describe('groups', () => {
  const a = geoOf('a', 'card', 0, 0, 100, 80, { R: 20, z: 1 });
  const b = geoOf('b', 'card', 108, 0, 120, 80, { R: 20, z: 1 });
  it('groupRing spans the members and names the corner owners', () => {
    const r = groupRing(a, [a, b])!;
    expect([r.l, r.t, r.r, r.b]).toEqual([0, 0, 228, 80]);
    expect(r.cg!.nw.id).toBe('a');
    expect(r.cg!.se.id).toBe('b');
  });
  it('groupRing needs two members with the same lean', () => {
    expect(groupRing(a, [a])).toBeNull();
    expect(groupRing(a, [a, { ...b, tilt: 10 }])).toBeNull();
  });
  it('a leaning group is worked out in its own frame', () => {
    const ra = { ...a, tilt: 30 };
    const rb = { ...b, tilt: 30 };
    const r = groupRing(ra, [ra, rb])!;
    expect(r.turn).toBe(30);
    expect(r.px).toBe(ra.cx);
  });
  it('cornerOn: the hovered corner of a card is the ring corner it owns', () => {
    const r = groupRing(a, [a, b])!;
    expect(cornerOn(r, b, 'ne', 'ne')).toBe(true);
    expect(cornerOn(r, a, 'ne', 'ne')).toBe(false);
    expect(cornerOn(r, b, 'ne', 'se')).toBe(false);
  });
  it('unionGeo is the bounding box', () => {
    const u = unionGeo(a, [a, b]);
    expect([u.l, u.r, u.cx]).toEqual([0, 228, 114]);
  });
});

describe('edge handle and easing', () => {
  it('handleTarget is 0 in static mode and follows the pointer in follow mode', () => {
    const g = card(0, 0, 200, 400);
    expect(handleTarget(g, 'e', 40, 200, 300, ctx())).toBe(0);
    const f = handleTarget(g, 'e', 40, 200, 300, ctx({ mode: 'follow' }));
    expect(f).toBeGreaterThan(0);
    expect(f).toBeLessThanOrEqual(200 - 24 - 20);
  });
  it('handleTarget on a docked window slides to within 6 px of its ends (D-98), a card stops at its radius', () => {
    const look = { mode: 'follow' };
    const win = card(0, 0, 360, 600, { dock: true, R: 24 });
    // pointer far below the window: clamped to half the height minus 6 minus half the handle
    expect(handleTarget(win, 'e', 40, 360, 2000, ctx(look))).toBe(300 - 6 - 20);
    expect(handleTarget(win, 'e', 40, 360, -2000, ctx(look))).toBe(-(300 - 6 - 20));
    expect(handleTarget(card(0, 0, 360, 600), 'e', 40, 360, 2000, ctx(look))).toBe(300 - 24 - 20);
  });
  it('bezierAt hits the ends, sqEase too', () => {
    expect(bezierAt([0.2, 0.8, 0.2, 1], 0)).toBeCloseTo(0, 5);
    expect(bezierAt([0.2, 0.8, 0.2, 1], 1)).toBeCloseTo(1, 5);
    expect(bezierAt([0, 0, 1, 1], 0.5)).toBeCloseTo(0.5, 5);
    for (const c of ['linear', 'smooth', 'out', 'spring']) {
      expect(sqEase(0, { sqCurve: c })).toBeCloseTo(0, 5);
      expect(sqEase(1, { sqCurve: c })).toBeCloseTo(1, 5);
    }
    expect(sqEase(0.5, { sqEase: 'cubic-bezier(0, 0, 1, 1)' })).toBeCloseTo(0.5, 4);
  });
});
