import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import {
  ASSIST_REACH,
  assistCommit,
  assistStep,
  createAssist,
  isSolid,
  midHit,
  partedBoxes,
  partingOffsets,
  pushOut,
  reachCardF,
  reachZoomF,
  stopBoxes,
  stopResize,
  type AssistSetup,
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
const settings = { safeGap: 24, friction: 40, grid: 8 };
// the held card A sits left of B, 200 apart
const A = card('a', 0, 0, 100, 100);
const B = card('b', 300, 0, 100, 100);
const setup = (over: Partial<AssistSetup> = {}): AssistSetup => ({
  carry: ['a'],
  leadId: 'a',
  items: [A, B],
  settings,
  ...over,
});

describe('createAssist', () => {
  it('returns null when it has nothing to do', () => {
    expect(createAssist(setup({ leadId: 'zz' }))).toBeNull();
    expect(createAssist(setup({ isZone: (o) => o.id === 'a' }))).toBeNull();
    expect(createAssist(setup({ safeArea: false }))).toBeNull();
    expect(createAssist(setup({ ignore: () => true }))).toBeNull();
    expect(createAssist(setup({ safeArea: false, gridSnap: true }))?.obstacles).toEqual([]);
  });
  it('collects obstacles within reach, skipping zones, docked, inactive tabs, children of carried cards and overlaps', () => {
    const items = [
      A,
      B,
      card('far', ASSIST_REACH + 200, 0, 10, 10),
      card('zone', 0, 300, 100, 100),
      card('docked', 0, 500, 100, 100, { dock: { side: 'left', col: 0, row: 0, w: 420 } }),
      card('tab', 0, 600, 100, 100, { tab: { host: 'h', index: 1 } }),
      card('kid', 0, 700, 100, 100, { parent: { id: 'a' } }),
      card('over', 50, 50, 100, 100),
      card('flat', 0, 800, 0, 100),
      card('other', 0, -300, 100, 100),
    ];
    const st = createAssist(setup({ items, isZone: (o) => o.id === 'zone', isObstacle: (o) => o.id !== 'other' }))!;
    expect(st.obstacles.map((o) => o.id)).toEqual(['b']);
    expect(st.obstacles[0].gap0).toBe(200);
  });
});

describe('assistStep', () => {
  it('moves freely when nothing is near', () => {
    const st = createAssist(setup())!;
    const r = assistStep(st, { raw: { x: 50, y: 10 }, zoom: 1 });
    expect(r.offset).toEqual({ x: 50, y: 10 });
    expect(r.box).toEqual({ x: 50, y: 10, w: 100, h: 100 });
    expect(r.join).toBeNull();
    expect(r.pressing).toBeNull();
    expect(r.breakThrough).toBe(false);
  });
  it('stops at the safe gap and reports the push', () => {
    const st = createAssist(setup())!;
    const r = assistStep(st, { raw: { x: 190, y: 0 }, zoom: 1 });
    expect(r.offset).toEqual({ x: 176, y: 0 }); // 300 - 24 - 100
    expect(r.pressing).toMatchObject({ id: 'b', side: 'w' });
    expect(r.pressing!.k).toBeCloseTo(14 / 40);
  });
  it('breaks through past friction / zoom and previews the join', () => {
    const st = createAssist(setup())!;
    const r = assistStep(st, { raw: { x: 220, y: 0 }, zoom: 1 }); // depth 44 > 40
    expect(r.breakThrough).toBe(true);
    expect(r.offset).toEqual({ x: 220, y: 0 });
    expect(r.join).toMatchObject({ targetId: 'b', side: 'w', slot: { x: 192, y: 0, w: 100, h: 100 } });
    // stays through until pulled back out of the room
    const r2 = assistStep(r.state, { raw: { x: 200, y: 0 }, zoom: 1 });
    expect(r2.join?.targetId).toBe('b');
    const r3 = assistStep(r2.state, { raw: { x: 0, y: 0 }, zoom: 1 });
    expect(r3.join).toBeNull();
    expect(r3.breakThrough).toBe(false);
    expect(r3.state.cand).toBeNull();
  });
  it('friction scales with zoom', () => {
    const st = createAssist(setup())!;
    expect(assistStep(st, { raw: { x: 200, y: 0 }, zoom: 1 }).breakThrough).toBe(false); // depth 24 < 40
    expect(assistStep(st, { raw: { x: 200, y: 0 }, zoom: 2 }).breakThrough).toBe(true); // 24 > 20
  });
  it('through a card that cannot link: no preview, still free inside', () => {
    const st = createAssist(setup({ canLink: (o) => o.id !== 'b' }))!;
    const r = assistStep(st, { raw: { x: 220, y: 0 }, zoom: 1 });
    expect(r.breakThrough).toBe(true);
    expect(r.join).toBeNull();
    expect(assistCommit(r.state)).toBeNull();
  });
  it('connect off: through but never a join', () => {
    const st = createAssist(setup({ connect: false }))!;
    expect(assistStep(st, { raw: { x: 220, y: 0 }, zoom: 1 }).join).toBeNull();
  });
  it('Cmd moves freely; a carried group into a preview keeps the assist', () => {
    const st = createAssist(setup())!;
    expect(assistStep(st, { raw: { x: 250, y: 0 }, meta: true, zoom: 1 }).offset).toEqual({ x: 250, y: 0 });
    const items = [
      card('a', 0, 0, 100, 100, { glue: { g: 'g', ax: 'row' } }),
      card('a2', 108, 0, 100, 100, { glue: { g: 'g', ax: 'row' } }),
      card('b', 400, 0, 100, 100),
    ];
    const g = createAssist(setup({ items, carry: ['a', 'a2'] }))!;
    const r = assistStep(g, { raw: { x: 230, y: 0 }, zoom: 1 }); // depth 62
    expect(r.join?.targetId).toBe('b');
    const r2 = assistStep(r.state, { raw: { x: 230, y: 0 }, meta: true, zoom: 1 });
    expect(r2.join?.targetId).toBe('b');
  });
  it('keeps a closer starting gap instead of jumping', () => {
    const items = [A, card('b', 110, 0, 100, 100)];
    const st = createAssist(setup({ items }))!;
    const r = assistStep(st, { raw: { x: 0, y: 5 }, zoom: 1 });
    expect(r.offset).toEqual({ x: 0, y: 5 });
    expect(assistStep(st, { raw: { x: 5, y: 0 }, zoom: 1 }).offset).toEqual({ x: 0, y: 0 });
  });
  it('pushes out on every side', () => {
    const items = [A, card('b', 0, 300, 100, 100)];
    const st = createAssist(setup({ items }))!;
    expect(assistStep(st, { raw: { x: 0, y: 190 }, zoom: 1 }).pressing?.side).toBe('n');
    const st2 = createAssist(setup({ items: [card('a', 0, 400, 100, 100), card('b', 0, 0, 100, 100)] }))!;
    expect(assistStep(st2, { raw: { x: 0, y: -290 }, zoom: 1 }).offset).toEqual({ x: 0, y: -276 });
    const st3 = createAssist(setup({ items: [card('a', 400, 0, 100, 100), card('b', 0, 0, 100, 100)] }))!;
    expect(assistStep(st3, { raw: { x: -290, y: 0 }, zoom: 1 }).offset).toEqual({ x: -276, y: 0 });
  });
  it('grid snap moves the lead corner in steps of settings.grid', () => {
    const st = createAssist(setup({ items: [card('a', 3, 3, 100, 100)], gridSnap: true }))!;
    expect(assistStep(st, { raw: { x: 10, y: 1 }, zoom: 1 }).offset).toEqual({ x: 13, y: 5 });
    expect(assistStep(st, { raw: { x: 10, y: 1 }, meta: true, zoom: 1 }).offset).toEqual({ x: 10, y: 1 });
  });
  it('the alignment snapper adjusts and returns guides', () => {
    const snapper = {
      snap: (_b: unknown, free: boolean) => (free ? { dx: 0, dy: 0 } : { dx: 2, dy: 0, guides: ['g'] }),
    };
    const st = createAssist(setup({ snapper }))!;
    const r = assistStep(st, { raw: { x: 10, y: 0 }, zoom: 1 });
    expect(r.offset).toEqual({ x: 12, y: 0 });
    expect(r.guides).toEqual(['g']);
    expect(assistStep(st, { raw: { x: 10, y: 0 }, zoom: 1, meta: true }).guides).toEqual([]);
  });
  it('stands back over a container that lays out its cards', () => {
    const st = createAssist(setup({ standBack: [{ x: 200, y: -100, w: 400, h: 400 }] }))!;
    expect(assistStep(st, { raw: { x: 220, y: 0 }, zoom: 1 }).offset).toEqual({ x: 220, y: 0 });
  });
  it('no obstacles: plain move', () => {
    const st = createAssist(setup({ items: [A] }))!;
    expect(assistStep(st, { raw: { x: 1, y: 2 }, zoom: 1 }).offset).toEqual({ x: 1, y: 2 });
  });
  it('join reach links without pushing through', () => {
    const st = createAssist(setup({ reach: { size: 40 } }))!;
    const r = assistStep(st, { raw: { x: 150, y: 0 }, zoom: 1 }); // gap 50 < 24 + 40
    expect(r.join?.targetId).toBe('b');
    const off = createAssist(setup({ reach: { size: 40 }, canLink: (o) => o.id !== 'b' }))!;
    expect(assistStep(off, { raw: { x: 150, y: 0 }, zoom: 1 }).join).toBeNull();
  });
  it('the middle of a card makes tabs when allowed', () => {
    const st = createAssist(setup({ tabsOk: () => true }))!;
    const r = assistStep(st, { raw: { x: 300, y: 0 }, zoom: 1 });
    expect(r.tab).toEqual({ targetId: 'b' });
    expect(assistCommit(r.state)).toEqual({ kind: 'tab', targetId: 'b' });
    const reach = createAssist(setup({ tabsOk: () => true, reach: { size: 10 }, canLink: (o) => o.id !== 'b' }))!;
    expect(assistStep(reach, { raw: { x: 300, y: 0 }, zoom: 1 }).tab).toEqual({ targetId: 'b' });
  });
  it('parted neighbours show as pushed boxes during an insert', () => {
    const items = [
      card('t', 0, 0, 100, 100, { glue: { g: 'g', ax: 'row' } }),
      card('u', 108, 0, 100, 100, { glue: { g: 'g', ax: 'row' } }),
      card('a', 40, 300, 50, 50),
    ];
    const st = createAssist(setup({ items, carry: ['a'], leadId: 'a' }))!;
    const r = assistStep(st, { raw: { x: 10, y: -230 }, zoom: 1 });
    expect(r.join).toMatchObject({ targetId: 't', side: 's' });
    const st2 = createAssist(setup({ items: [items[0], items[1], card('a', 300, 20, 50, 50)], carry: ['a'] }))!;
    // approaching u from the east: joins after u, nothing parts
    expect(assistStep(st2, { raw: { x: -80, y: 0 }, zoom: 1 }).pushed).toEqual({});
    const st3 = createAssist(
      setup({ items: [items[0], items[1], card('a', 300, 20, 50, 50)], carry: ['a'], canLink: () => true }),
    )!;
    const r3 = assistStep(st3, { raw: { x: -250, y: 0 }, zoom: 1 }); // into the seam between t and u: through u, side w
    expect(r3.join?.insert).toBe(true);
    expect(Object.keys(r3.pushed)).toEqual(['u']);
  });
});

describe('assistCommit', () => {
  it('returns the join ops after a preview, else null', () => {
    const st = createAssist(setup())!;
    const r = assistStep(st, { raw: { x: 220, y: 0 }, zoom: 1 });
    const c = assistCommit(r.state)!;
    expect(c.kind).toBe('join');
    expect(c.kind === 'join' && c.ops.length).toBe(2);
    expect(assistCommit(r.state, false)).toBeNull();
    expect(assistCommit(null)).toBeNull();
    const gone = { ...r.state, setup: { ...r.state.setup, items: [{ ...A, locked: true }, B] } };
    expect(assistCommit(gone)).toBeNull();
  });
});

describe('helpers', () => {
  it('pushOut and midHit', () => {
    const o = { x: 100, y: 100, w: 100, h: 100 };
    expect(pushOut({ x: 0, y: 100, w: 90, h: 100 }, o, 24)).toEqual({ dx: -14, dy: 0, depth: 14, side: 'w' });
    expect(pushOut({ x: 210, y: 100, w: 90, h: 100 }, o, 24)).toEqual({ dx: 14, dy: 0, depth: 14, side: 'e' });
    expect(pushOut({ x: 100, y: 0, w: 100, h: 90 }, o, 24).side).toBe('n');
    expect(pushOut({ x: 100, y: 210, w: 100, h: 90 }, o, 24)).toEqual({ dx: 0, dy: 14, depth: 14, side: 's' });
    expect(midHit({ x: 100, y: 100, w: 100, h: 100 }, o, 64)).toBe(true);
    expect(midHit({ x: 140, y: 100, w: 100, h: 100 }, o, 64)).toBe(false);
    expect(midHit(o, o, 0)).toBe(false);
  });
  it('reach factors', () => {
    expect(reachCardF({ x: 0, y: 0, w: 600, h: 600 })).toBe(1);
    expect(reachCardF({ x: 0, y: 0, w: 600, h: 600 }, { cardK: 1 })).toBe(2);
    expect(reachCardF({ x: 0, y: 0, w: 60, h: 60 }, { cardK: 1 })).toBe(0.5);
    expect(reachCardF({ x: 0, y: 0, w: 450, h: 450 }, { cardK: 1, cardRef: 300, cardMin: 0, cardMax: 9 })).toBe(1.5);
    expect(reachZoomF(2)).toBe(1);
    expect(reachZoomF(2, { zoomK: 1 })).toBe(0.5);
    expect(reachZoomF(0.5, { zoomK: 1, zoomRef: 50 })).toBe(1);
  });
  it('isSolid', () => {
    expect(isSolid(A)).toBe(true);
    expect(isSolid({ ...A, hidden: true })).toBe(false);
    expect(isSolid({ ...A, tab: { host: 'h', index: 0, active: true } })).toBe(true);
    expect(isSolid({ ...A, x: NaN })).toBe(false);
  });
  it('partingOffsets: cards from the insert index slide by the slot plus a gap', () => {
    const m = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(partingOffsets(m, 1, 120, 'row')).toEqual({ b: { dx: 128, dy: 0 }, c: { dx: 128, dy: 0 } });
    expect(partingOffsets(m, 2, 50, 'col', 10)).toEqual({ c: { dx: 0, dy: 60 } });
    expect(partingOffsets(m, 0, 0, 'row', 0)).toEqual({});
    expect(partingOffsets(m, -3, 1, 'row', 0)).toHaveProperty('a');
    expect(partedBoxes(null, [A])).toEqual({});
    expect(partedBoxes({ others: { a: { dx: 5, dy: 1 }, zz: { dx: 1, dy: 1 } } }, [A])).toEqual({
      a: { x: 5, y: 1, w: 100, h: 100 },
    });
  });
});

describe('stops', () => {
  const me = card('me', 0, 0, 100, 100);
  it('stopBoxes: other cards with the room to keep, never its own group or zones', () => {
    const items = [
      me,
      card('r', 150, 0, 100, 100),
      card('mate', 108, 0, 10, 10),
      card('z', 0, 200, 50, 50),
      card('kid', 300, 0, 10, 10, { parent: { id: 'mate' } }),
      card('o', 50, 50, 100, 100),
    ];
    const b = stopBoxes(me, items, { skipIds: ['mate'], isZone: (o) => o.id === 'z' })!;
    expect(b).toEqual([{ x: 150, y: 0, w: 100, h: 100, g: 24 }]);
    expect(stopBoxes(me, items, { isZone: (o) => o.id === 'me' })).toBeNull();
    expect(stopBoxes(me, [me, card('n', 110, 0, 10, 10)], { room: 8 })).toEqual([{ x: 110, y: 0, w: 10, h: 10, g: 8 }]);
    expect(stopBoxes(me, [me, card('n', 104, 0, 10, 10)])![0].g).toBe(4);
    expect(stopBoxes(me, [me, card('n', 200, 0, 10, 10)], { isObstacle: () => false })).toEqual([]);
  });
  it('stopResize stops each moving edge at the room', () => {
    const k = { x: 0, y: 0, w: 100, h: 100 };
    const right = [{ x: 150, y: 0, w: 100, h: 100, g: 24 }];
    expect(stopResize(right, k, 'e', 300, 100)).toEqual({ w: 126, h: 100 });
    expect(stopResize(right, k, 'e', 110, 100)).toEqual({ w: 110, h: 100 });
    expect(stopResize(null, k, 'e', 300, 100)).toEqual({ w: 300, h: 100 });
    expect(stopResize(right, k, 'se', 300, 300, true)).toEqual({ w: 126, h: 126 });
    const left = [{ x: -150, y: 0, w: 100, h: 100, g: 24 }];
    expect(stopResize(left, k, 'w', 300, 100)).toEqual({ w: 126, h: 100 });
    const below = [{ x: 0, y: 150, w: 100, h: 100, g: 24 }];
    expect(stopResize(below, k, 's', 100, 300)).toEqual({ w: 100, h: 126 });
    const above = [{ x: 0, y: -150, w: 100, h: 100, g: 24 }];
    expect(stopResize(above, k, 'n', 100, 300)).toEqual({ w: 100, h: 126 });
    // not across the moving range: no stop
    expect(stopResize([{ x: 150, y: 500, w: 10, h: 10, g: 24 }], k, 'e', 300, 100)).toEqual({ w: 300, h: 100 });
    expect(stopResize([{ x: 500, y: 150, w: 10, h: 10, g: 24 }], k, 'nw', 300, 300).h).toBe(300);
  });
});

describe('zone mode (D-105: solid zones keep the safe area)', () => {
  // T is a template (solid zone) with a card on it; L is another solid zone; S a section (zone, not solid)
  const T = card('T', 0, 0, 400, 300, { type: 'frame' });
  const onT = card('onT', 50, 50, 100, 100);
  const L = card('L', 600, 0, 300, 300, { type: 'linkset' });
  const onL = card('onL', 650, 50, 100, 100);
  const loose = card('loose', 0, 500, 100, 100);
  const S = card('S', 0, -800, 400, 300, { type: 'area' });
  const caps = {
    isZone: (o: Item) => ['frame', 'linkset', 'area'].includes(o.type),
    solid: (o: Item) => o.type === 'frame' || o.type === 'linkset',
  };
  const zs = (over: Partial<AssistSetup> = {}): AssistSetup => ({
    carry: ['T', 'onT'],
    leadId: 'T',
    items: [T, onT, L, onL, loose, S],
    settings,
    ...caps,
    ...over,
  });

  it('a moving solid zone sets up in zone mode; its cards ride along and other solid zones are obstacles', () => {
    const st = createAssist(zs())!;
    expect(st.zoneMode).toBe(true);
    expect(st.movers.map((o) => o.id)).toEqual(['T']);
    expect(st.start).toEqual({ x: 0, y: 0, w: 400, h: 300 });
    // L is an obstacle, the card on L is covered by L's room, the section is not, the loose card is
    expect(st.obstacles.map((o) => o.id).sort()).toEqual(['L', 'loose']);
    // without the `solid` predicate a zone turns the assist off, as before
    expect(createAssist(zs({ solid: undefined }))).toBeNull();
    // a section (zone, not solid) carried with it still turns it off
    expect(createAssist(zs({ carry: ['T', 'S'] }))).toBeNull();
    // carrying a card: no zone mode, zones are no obstacles
    const c = createAssist(zs({ carry: ['loose'], leadId: 'loose' }))!;
    expect(c.zoneMode).toBe(false);
    expect(c.obstacles.map((o) => o.id).sort()).toEqual(['onL', 'onT']);
  });

  it('keeps the safe distance, never breaks through, never links', () => {
    const st = createAssist(zs({ items: [T, onT, L] }))!;
    // pushing far into L: held at the safe gap, no break-through, no join
    const r = assistStep(st, { raw: { x: 260, y: 0 }, zoom: 1 });
    expect(r.offset).toEqual({ x: 600 - 24 - 400, y: 0 });
    expect(r.breakThrough).toBe(false);
    expect(r.join).toBeNull();
    expect(r.tab).toBeNull();
    expect(r.pressing).toMatchObject({ id: 'L', side: 'w' });
    expect(assistCommit(r.state)).toBeNull();
    // the join reach and tabs stay off too
    const reach = createAssist(zs({ items: [T, onT, L], reach: { size: 200 }, tabsOk: () => true }))!;
    const r2 = assistStep(reach, { raw: { x: 150, y: 0 }, zoom: 1 });
    expect(r2.join).toBeNull();
    expect(r2.breakThrough).toBe(false);
    // standBack boxes do not switch it off
    const sb = createAssist(zs({ items: [T, onT, L], standBack: [{ x: -1000, y: -1000, w: 5000, h: 5000 }] }))!;
    expect(assistStep(sb, { raw: { x: 260, y: 0 }, zoom: 1 }).offset.x).toBe(176);
  });

  it('a card carried with the zone but outside it still keeps the distance', () => {
    const out = card('out', 0, 320, 100, 100);
    const st = createAssist(zs({ carry: ['T', 'onT', 'out'], items: [T, onT, out, L] }))!;
    expect(st.movers.map((o) => o.id)).toEqual(['T', 'out']);
  });
});
