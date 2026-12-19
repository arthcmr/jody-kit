// media/edgeGeom.js has no test in jody-app; these cover the port and the ports module.
import { describe, expect, it } from 'vitest';
import type { Item } from '../types';
import { mk } from '../layout/testWorld';
import {
  arrowCurve,
  arrowHead,
  bezierHits,
  curve,
  curveHits,
  edgeCurve,
  edgeHits,
  ends,
  facing,
  portY,
  sideAt,
  sidePt,
} from './edgeGeom';
import { PORTS, cardAt, createEdgeOps, edgePath, edgesOf, portAt, portPoint, portsVisible } from './ports';

const A = { x: 0, y: 0, w: 100, h: 100 };
const B = { x: 300, y: 0, w: 100, h: 100 };

describe('edgeGeom', () => {
  it('meets a card by its type', () => {
    expect(portY({ ...A, type: 'prompt' })).toBe(27);
    expect(portY({ ...A, type: 'media', h: 300 })).toBe(60);
    expect(portY({ ...A, type: 'media', h: 50 })).toBe(20);
    expect(portY(A)).toBe(50);
  });
  it('leaves right or left toward the other card', () => {
    expect(ends(A, B)).toEqual({ p: { x: 100, y: 50 }, q: { x: 300, y: 50 }, dir: 1 });
    expect(ends(B, A)).toEqual({ p: { x: 300, y: 50 }, q: { x: 100, y: 50 }, dir: -1 });
  });
  it('curves with a control offset of at least 50', () => {
    expect(curve(A, B).d).toBe('M100,50 C200,50 200,50 300,50');
    expect(curve(A, { ...B, x: 120 }).c1).toEqual({ x: 150, y: 50 });
  });
  it('hit tests the curve against a rect', () => {
    expect(curveHits(A, B, { x: 190, y: 40, w: 20, h: 20 })).toBe(true);
    expect(curveHits(A, B, { x: 190, y: 400, w: 20, h: 20 })).toBe(false);
    expect(
      bezierHits(
        { p: { x: 0, y: 0 }, q: { x: 10, y: 0 }, c1: { x: 0, y: 0 }, c2: { x: 10, y: 0 } },
        { x: 4, y: -1, w: 2, h: 2 },
      ),
    ).toBe(true);
  });
  it('sides, facing, along', () => {
    expect(sidePt(A, 'n')).toEqual({ x: 50, y: 0 });
    expect(sidePt(A, 's')).toEqual({ x: 50, y: 100 });
    expect(sidePt(A, 'e')).toEqual({ x: 100, y: 50 });
    expect(sidePt(A, 'w')).toEqual({ x: 0, y: 50 });
    expect(facing(A, { x: 500, y: 60 })).toBe('e');
    expect(facing(A, { x: -500, y: 60 })).toBe('w');
    expect(facing(A, { x: 50, y: 500 })).toBe('s');
    expect(facing(A, { x: 50, y: -500 })).toBe('n');
    expect(sideAt(A, 'e', 0.25)).toEqual({ x: 100, y: 25 });
    expect(sideAt(A, 's', 0.25)).toEqual({ x: 25, y: 100 });
    expect(sideAt(A, 'n', 0.5)).toEqual({ x: 50, y: 0 });
    expect(sideAt(A, 'w', null)).toEqual({ x: 0, y: 50 });
  });
  it('arrows leave straight out of their side and bend round', () => {
    const c = arrowCurve(A, 'e', B, null, null);
    expect(c.p).toEqual({ x: 100, y: 50 });
    expect(c.q).toEqual({ x: 300, y: 50 });
    expect(c.c1).toEqual({ x: 190, y: 50 });
    expect(c.c2).toEqual({ x: 210, y: 50 });
    expect(c.ang).toBeCloseTo(0); // pointing right, into the w side of B
    const free = arrowCurve(A, 's', null, null, { x: 50, y: 110 });
    expect(free.c1.y - free.p.y).toBe(24);
    expect(free.c2).toEqual({ x: 50, y: 110 - 24 });
    const sideways = arrowCurve(A, 'e', null, null, { x: 900, y: 60 });
    expect(sideways.c2.y).toBe(60);
    expect(arrowCurve(A, 'e', B, 'n', null).q).toEqual({ x: 350, y: 0 });
    expect(arrowCurve(A, 'e', null, null, { x: 100, y: 50 }).c2).toEqual({ x: 100, y: 50 + 24 }); // no offset: comes in from below
  });
  it('draws an open V head', () => {
    expect(arrowHead({ x: 0, y: 0 }, 0, 10)).toMatch(/^M-?\d.* L0,0 L/);
  });
  it('draws edges of both kinds, or nothing', () => {
    const get = (id: string) => (({ a: A, b: B }) as Record<string, typeof A>)[id];
    expect(edgeCurve({ from: 'a', to: 'b' }, get)!.d).toBe(curve(A, B).d);
    expect(edgeCurve({ from: 'a', fs: 'e', to: 'b' }, get)!.q).toEqual({ x: 300, y: 50 });
    expect(edgeCurve({ from: 'a', fs: 'e', tx: 500, ty: 9 }, get)!.q).toEqual({ x: 500, y: 9 });
    expect(edgeCurve({ from: 'x', to: 'b' }, get)).toBeNull();
    expect(edgeCurve({ from: 'a', fs: 'e', to: 'gone' }, get)).toBeNull();
    expect(edgeCurve({ from: 'a', fs: 'e' }, get)).toBeNull();
    expect(edgeCurve({ from: 'a', to: 'gone' }, get)).toBeNull();
    expect(edgeHits({ from: 'a', to: 'b' }, get, { x: 190, y: 40, w: 20, h: 20 })).toBe(true);
    expect(edgeHits({ from: 'x', to: 'b' }, get, { x: 190, y: 40, w: 20, h: 20 })).toBe(false);
  });
});

describe('ports', () => {
  const s = mk('s', 'sticky', 0, 0, 160, 112);
  it('shows a port along e/w sides, clear of the corners, not on rotated cards', () => {
    expect(portAt(s, { x: 170, y: 56 }, 1)).toEqual({ id: 's', side: 'e', along: 0.5 });
    expect(portAt(s, { x: -10, y: 56 }, 1)).toMatchObject({ side: 'w' });
    expect(portAt(s, { x: 170, y: 10 }, 1)).toBeNull();
    expect(portAt(s, { x: 200, y: 56 }, 1)).toBeNull();
    expect(portAt(s, { x: 80, y: 120 }, 1)).toBeNull();
    expect(portAt(s, { x: 80, y: 120 }, 1, ['s'])).toMatchObject({ side: 's', along: 0.5 });
    expect(portAt(s, { x: 80, y: -10 }, 1, ['n'])).toMatchObject({ side: 'n' });
    expect(portAt({ ...s, rot: 5 }, { x: 170, y: 56 }, 1)).toBeNull();
    expect(portAt(s, { x: 200, y: 56 }, 0.5)).toMatchObject({ side: 'e' });
  });
  it('places the dot outside the side and hides it at low zoom', () => {
    expect(portPoint(s, 'e', 0.5, 1)).toEqual({ x: 160 + PORTS.gap, y: 56 });
    expect(portPoint(s, 'w', 2, 2)).toEqual({ x: -7, y: 112 });
    expect(portPoint(s, 's', 0, 1)).toEqual({ x: 0, y: 112 + 14 });
    expect(portPoint(s, 'n', 1, 1)).toEqual({ x: 160, y: -14 });
    expect(portsVisible(70)).toBe(true);
    expect(portsVisible(69)).toBe(false);
  });
  it('picks the smallest card under the end, skipping edges', () => {
    const big = mk('big', 'note', 0, 0, 1000, 1000);
    const small = mk('small', 'sticky', 10, 10, 100, 100);
    expect(cardAt({ x: 20, y: 20 }, [big, small, mk('e', 'edge', 0, 0, 5000, 5000)])?.id).toBe('small');
    expect(cardAt({ x: 20, y: 20 }, [big, small], 'small')?.id).toBe('big');
    expect(cardAt({ x: 9999, y: 20 }, [big])).toBeNull();
  });
  it('paths to a card or a point', () => {
    expect(edgePath({ box: A, side: 'e' }, { box: B }).d).toBe(arrowCurve(A, 'e', B, undefined, null).d);
    expect(edgePath({ box: A, side: 'e', along: 0.2 }, { x: 500, y: 500 }).head).toMatch(/L500,500/);
  });
  it('creates the edge item between two cards or to a point', () => {
    const make = (type: string, data: Record<string, unknown>): Item => mk('E', type, 5, 5, 5, 5, { data });
    const b = mk('b', 'sticky', 400, 0, 160, 112);
    expect(createEdgeOps(s, 'e', 0.33333, b, make)).toEqual([
      {
        op: 'add',
        item: {
          id: 'E',
          type: 'edge',
          x: 0,
          y: 0,
          w: 0,
          h: 0,
          data: { from: 's', fs: 'e', fa: 0.333, to: 'b', ts: 'w' },
        },
      },
    ]);
    expect(createEdgeOps(s, 's', 0.5, mk('c', 'sticky', 0, 400, 160, 112), make)[0]).toMatchObject({
      item: { data: { ts: 'n' } },
    });
    expect(createEdgeOps(s, 'n', 0.5, mk('c', 'sticky', 0, -400, 160, 112), make)[0]).toMatchObject({
      item: { data: { ts: 's' } },
    });
    expect(createEdgeOps(s, 'w', 0.5, mk('c', 'sticky', -400, 0, 160, 112), make)[0]).toMatchObject({
      item: { data: { ts: 'e' } },
    });
    expect(createEdgeOps(s, 'e', 0.5, { x: 10.4, y: 20.6 }, make)[0]).toMatchObject({
      item: { data: { tx: 10, ty: 21 } },
    });
    expect(createEdgeOps(s, 'e', 0.5, s, make)).toEqual([]);
  });
  it('lists the edges touching cards', () => {
    const e1 = mk('e1', 'edge', 0, 0, 0, 0, { data: { from: 'a', to: 'b' } });
    const e2 = mk('e2', 'edge', 0, 0, 0, 0, { data: { from: 'c', tx: 1, ty: 1 } });
    expect(edgesOf(['b'], [e1, e2, mk('x', 'sticky', 0, 0, 1, 1)]).map((e) => e.id)).toEqual(['e1']);
    expect(edgesOf(['c'], [e1, e2]).map((e) => e.id)).toEqual(['e2']);
  });
});
