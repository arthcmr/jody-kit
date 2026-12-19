import { describe, expect, it } from 'vitest';
import {
  CURSOR_DEF,
  DEFAULT_LOOK,
  DEFAULT_SETTINGS,
  KP,
  LAB_TUNED,
  blendAt,
  createCursorSettings,
  cursorSettings,
  ensureKf,
  kfAt,
  kfList,
  kv,
  pick,
  resolveSettings,
  zOf,
} from './settings';

describe('cursor settings (ported from cursors/settings.test.js)', () => {
  it('three keyframes by default, blended in log-zoom', () => {
    const c = createCursorSettings();
    expect(c.kfList().map((o) => o.f.id)).toEqual(['min', 'one', 'max']);
    const one = c.S.kf!.find((f) => f.id === 'one')!;
    const max = c.S.kf!.find((f) => f.id === 'max')!;
    one.v.gap = 10;
    max.v.gap = 30;
    const zOne = c.kfList()[1]!.z;
    const zMax = c.kfList()[2]!.z;
    const mid = Math.sqrt(zOne * zMax);
    expect(Math.round(c.blendAt('gap', mid))).toBe(20);
    expect(c.blendAt('gap', zMax * 2)).toBe(30);
    c.S.kfEase = 'smooth';
    expect(Math.round(c.blendAt('gap', mid))).toBe(20);
  });

  it('edits go to the keyframe at this zoom, or wait as a draft', () => {
    const c = createCursorSettings();
    const zOne = c.kfList()[1]!.z;
    c.setKeyed('thick', 7, zOne);
    expect(c.S.kf!.find((f) => f.id === 'one')!.v.thick).toBe(7);
    expect(c.getDraft()).toBeNull();
    const z = zOne * 0.6;
    c.setKeyed('thick', 2, z);
    expect(c.getDraft()!.v.thick).toBe(2);
    c.setKeyed('gap', 3, z);
    expect(c.kv('thick', z)).toBe(2);
    c.addKf(z);
    expect(c.getDraft()).toBeNull();
    expect(c.kfList()).toHaveLength(4);
    const added = c.kfList().find((o) => !['min', 'one', 'max'].includes(o.f.id))!;
    expect(added.f.v.thick).toBe(2);
    expect(c.addKf(z)).toBe(added.f); // already there
    c.deleteKf(added.f);
    expect(c.kfList()).toHaveLength(3);
    c.deleteKf(c.S.kf!.find((f) => f.id === 'one'));
    expect(c.kfList()).toHaveLength(3);
    c.setKeyed('thick', 9, z);
    c.dropDraft();
    expect(c.getDraft()).toBeNull();
  });

  it('settings pasted from the lab keep only known keys', () => {
    const p = pick({ gap: 20, ix: 'v2', zMin: 10, hLight: 'press' });
    expect(Object.keys(p).sort()).toEqual(['gap', 'hLight']);
    expect(pick(null)).toEqual({});
  });

  it('added keyframes move between their neighbours; the ends stay', () => {
    const c = createCursorSettings();
    const one = c.kfList()[1]!;
    const f = c.addKf(one.z * 0.5);
    c.setKfZoom(f, one.z * 5);
    expect(zOf(f)).toBeLessThan(one.z);
    c.setKfValue(f, 'gap', 33);
    expect(f.v.gap).toBe(33);
    c.setKfValue(f, 'nope', 1);
    c.setKfValue(f, 'gap', NaN);
    expect(f.v.gap).toBe(33);
    const end = c.S.kf!.find((x) => x.id === 'one')!;
    c.setKfZoom(end, 0.2);
    expect(zOf(end)).toBe(one.z);
  });

  it('replaceAll resets, subscribe is told', () => {
    const c = createCursorSettings({ gap: 20 });
    expect(c.S.gap).toBe(20);
    let n = 0;
    const off = c.subscribe(() => n++);
    c.replaceAll({ thick: 9 });
    expect(c.S.gap).toBe(CURSOR_DEF.gap);
    expect(c.S.thick).toBe(9);
    off();
    c.replaceAll();
    expect(n).toBe(1);
  });

  it('pure helpers: kv with a draft, ensureKf fills bad values, zoom as an argument', () => {
    const s = cursorSettings();
    const z = s.kf![1]!;
    expect(kv('gap', 0.9, s)).toBe(12); // preset v02 'one' keyframe
    expect(kv('gap', 0.5, s, { z: 0.5, v: { gap: 99 } })).toBe(99);
    expect(kfAt(0.9, s)!.f).toBe(z);
    expect(kfList(s)).toHaveLength(3);
    // preset v02: hovScale 5 at the furthest-out keyframe, 2.5 from full zoom on
    expect(blendAt('hovScale', 0.01, s)).toBe(5);
    expect(blendAt('hovScale', 0.01)).toBe(5);
    expect(blendAt('hovScale', 0.9)).toBe(2.5);
    // with no keyframes stored, they are built from the flat values: hovScale doubles furthest out
    const flat = cursorSettings({ kf: null });
    expect(blendAt('hovScale', 0.01, flat)).toBe(CURSOR_DEF.hovScale * 2);
    const bad = cursorSettings({
      kf: [
        { id: 'min', z: 'min', v: {} },
        { id: 'one', z: 'one', v: { gap: 'x' } },
        { id: 'max', z: 'max' },
      ],
    });
    ensureKf(bad);
    for (const f of bad.kf!) for (const k of KP) expect(Number.isFinite(f.v[k])).toBe(true);
    const empty = cursorSettings();
    empty.kf = [];
    expect(blendAt('gap', 1, empty)).toBe(CURSOR_DEF.gap);
    expect(zOf({ id: 'x', z: 0.5, v: {} })).toBe(0.5);
  });
});

describe('DEFAULT_SETTINGS', () => {
  it('carries the shipped constants', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      profile: 'unified',
      grid: 8,
      dragStart: 4,
      dragStartLate: 6,
      resizeStart: 2,
      safeGap: 24,
      friction: 40,
      joinGap: 8,
      unlinkPull: 40,
      dockEdge: 44,
      dockWidth: 420,
      nestMargin: 12,
      liftIn: 150,
      liftOut: 220,
      settle: 260,
      part: 220,
      maxZoom: 1.35,
      fullZoom: 0.9,
      pinchBoost: 2.5,
      maxNestDepth: 1,
    });
    expect(DEFAULT_SETTINGS.liftScale).toBeCloseTo(1.018, 10);
    expect(DEFAULT_SETTINGS.minZoom).toBeCloseTo(0.1 * 9 ** 0.4, 10);
  });

  it('defines the look keys the board reads (zoneHeader, tabHead) and none it never reads', () => {
    expect(DEFAULT_LOOK).toMatchObject({ zoneHeader: 56, tabHead: 40 });
    for (const k of ['edgePan', 'panThrough', 'anyPartDrag']) expect(k in DEFAULT_LOOK, k).toBe(false);
  });
  it('look holds every TUNED key and every cursor DEF key', () => {
    for (const k of Object.keys(LAB_TUNED)) expect(k in DEFAULT_LOOK).toBe(true);
    for (const k of Object.keys(CURSOR_DEF)) {
      if (k === 'kf') continue;
      expect(k in DEFAULT_LOOK || `cursor:${k}` in DEFAULT_LOOK).toBe(true);
    }
    expect(DEFAULT_LOOK.hovEase).toBe('cubic-bezier(0.09, 0.85, 0.33, 1.01)');
    expect(DEFAULT_LOOK.hovEaseS).toBe(0.05);
    expect(DEFAULT_LOOK['cursor:arrowCol']).toBe('blue'); // preset v02
    expect(DEFAULT_LOOK.arrowCol).toBe('var(--look-arrow-col)');
    for (const v of Object.values(DEFAULT_LOOK)) expect(['number', 'string', 'boolean']).toContain(typeof v);
  });

  it('cursor look starts from preset v02 (D-93, C5), with no rotate or tilt keys (C1) and no hovArcs (A6)', () => {
    expect(CURSOR_DEF).toMatchObject({
      arrowCol: 'blue',
      arrowSize: 0.85,
      textSize: 0.8,
      baseSize: 1.35,
      cGlow: false,
      cGlowOp: 45,
      sweep: 70,
      text: '180:641',
      mode: 'follow',
      cmagS: 40,
      prof: 'taper',
      taper: 90,
      hLight: 'press',
      hGlowR: 26,
      hGlowOp: 30,
      hSpillMode: 'press',
      hSpillR: 90,
      hSpillOp: 15,
      arcMatch: false,
      hovLineOp: 5,
      hovLineGap: 5,
      hovLineW: 2.5,
      hovFillOp: 35,
      minz: 35,
      minzc: 35,
    });
    // colours stay tokens: nothing pasted as a hex
    for (const v of Object.values(CURSOR_DEF)) if (typeof v === 'string') expect(v).not.toMatch(/^#/);
    const one = CURSOR_DEF.kf!.find((f) => f.id === 'one')!;
    expect(one.v).toEqual({
      out: 14,
      inn: 14,
      corner: 44,
      cout: 8,
      cinn: 18,
      llen: 70,
      thick: 4,
      gap: 12,
      hovScale: 2.5,
      arcR: 24,
    });
    for (const k of ['hovTiltOn', 'hovTilt', 'rotSpread', 'rotStart', 'rotr', 'hovArcs']) {
      expect(k in CURSOR_DEF, k).toBe(false);
      expect(k in DEFAULT_LOOK, k).toBe(false);
      expect((KP as readonly string[]).includes(k), k).toBe(false);
    }
    expect('rotateSnap' in DEFAULT_SETTINGS).toBe(false);
  });

  it('look carries the D-1xx keys: pan inertia, section corners, edge pan, grip, drop-in and double-click', () => {
    expect(LAB_TUNED).toMatchObject({
      panInertia: true,
      panGlide: 200,
      panInertiaMax: 8.4,
      panInertiaMin: 0.3,
      piCurve: 'friction',
      piBoost: 0.8,
      piDur: 1200,
      piWindow: 100,
      piHold: 60,
      piStop: 0.03,
      piAxis: 0,
      piEdge: 'stop',
      aGap: 22,
      aExt: -23.5,
      aRound: 100,
      aWid: 4,
      aGapHeld: 3,
      aExtHeld: -5.5,
      aRoundHeld: 100,
      aWidHeld: 5,
      dragEdge: true,
      deZone: 48,
      deMin: 0.3,
      deMax: 3.6,
      deRamp: 160,
      deCurve: 1.6,
      gripLen: 26,
      gripLines: 2,
      gripGap: 5,
      gripStroke: 2,
      gripX: 20,
      gripY: 16,
      gripTint: 35,
      gripOp: 100,
      gripStrip: 40,
      gripFollow: 0.15,
      gripMinZ: 59,
      organizeOnDrop: true,
      dblCenter: true,
    });
    expect(LAB_TUNED.piEase.ease).toEqual([0.15, 0.85, 0.25, 1]);
    expect(DEFAULT_LOOK.piEase).toBe('cubic-bezier(0.15, 0.85, 0.25, 1)');
    // dropped leftovers (A6) and the grip colour (a token)
    for (const k of ['inertiaPanel', 'piReadout', 'gripCol']) expect(k in DEFAULT_LOOK, k).toBe(false);
  });

  it('resolveSettings merges nested bags', () => {
    const s = resolveSettings({
      grid: 16,
      enable: { dock: false },
      enableByType: { sticky: { link: true } },
      look: { safe: 30 },
    });
    expect(s.grid).toBe(16);
    expect(s.enable).toEqual({ dock: false });
    expect(s.look.safe).toBe(30);
    expect(s.look.friction).toBe(40);
    const t = resolveSettings({ enableByType: { sticky: { dock: true } }, grid: undefined }, s);
    expect(t.enableByType.sticky).toEqual({ link: true, dock: true });
    expect(t.grid).toBe(16);
    expect(resolveSettings()).toEqual(DEFAULT_SETTINGS);
    expect(resolveSettings(null).look).not.toBe(DEFAULT_SETTINGS.look);
  });
});
