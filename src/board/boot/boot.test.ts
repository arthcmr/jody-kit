import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { createBoardStore } from '../core/model';
import type { Item } from '../core/types';
import { buildBootSnapshot, paintBoot, parseBootSnapshot, serializeBootSnapshot, type BootSnapshot } from './index';

const items: Item[] = [
  { id: 'sec', type: 'section', x: -40, y: -40, w: 700, h: 400, data: { title: 'Week' } },
  { id: 'a', type: 'card', x: 0, y: 0, w: 240, h: 140, data: { title: 'Research' } },
  {
    id: 's',
    type: 'sticky',
    x: 300,
    y: 0,
    w: 180,
    h: 120,
    data: { text: 'Call the bank', color: 'pink', colorSet: true },
  },
  { id: 'e', type: 'edge', x: 0, y: 0, w: 0, h: 0, data: { from: 'a', to: 's' } },
  { id: 'hid', type: 'card', x: 0, y: 0, w: 10, h: 10, hidden: true, data: {} },
  { id: 'dock', type: 'card', x: 0, y: 0, w: 10, h: 10, dock: { side: 'left', col: 0, row: 0, w: 420 }, data: {} },
  { id: 'f', type: 'card', x: 0, y: 200, w: 240, h: 300, fold: true, data: { title: 'Folded' } },
];

describe('boot snapshot', () => {
  it('keeps silhouettes, zones first, skips edges, hidden and docked items', () => {
    const s = buildBootSnapshot(createBoardStore({ items }), { camera: { x: 10, y: 20, z: 0.9 } });
    expect(s.v).toBe(1);
    expect(s.cam).toEqual({ x: 10, y: 20, z: 0.9 });
    expect(s.items.map((x) => x.id)).toEqual(['sec', 'a', 's', 'f']);
    expect(s.items[0]).toMatchObject({ k: 'z', l: 'Week' });
    expect(s.items[2]).toMatchObject({ k: 'n', f: '#FFD9C7', l: 'Call the bank' });
    expect('r' in s.items[2]!).toBe(false);
    expect(s.items[3]!.h).toBe(72);
  });
  it('caps the count by distance to the view, and lets the app describe items', () => {
    const many: Item[] = Array.from({ length: 20 }, (_, i) => ({
      id: `m${i}`,
      type: 'card',
      x: i * 1000,
      y: 0,
      w: 100,
      h: 100,
      data: {},
    }));
    const s = buildBootSnapshot(createBoardStore({ items: many }), {
      maxItems: 3,
      camera: { x: 0, y: 0, z: 1 },
      viewport: { w: 200, h: 200 },
      describe: (it) => (it.id === 'm1' ? null : { l: `#${it.id}` }),
    });
    expect(s.items.map((x) => x.id)).toEqual(['m0', 'm2', 'm3']);
    expect(s.items[0]!.l).toBe('#m0');
  });
  it('round-trips through JSON and rejects junk', () => {
    const raw = serializeBootSnapshot(createBoardStore({ items }));
    expect(parseBootSnapshot(raw)?.items).toHaveLength(4);
    expect(parseBootSnapshot('{')).toBeNull();
    expect(parseBootSnapshot('{"v":2,"items":[]}')).toBeNull();
    expect(parseBootSnapshot(null)).toBeNull();
  });
});

describe('paintBoot', () => {
  const snap: BootSnapshot = buildBootSnapshot(createBoardStore({ items }), { camera: { x: 5, y: 6, z: 0.5 } });
  it('paints one silhouette per shape with the camera transform, then goes away', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const p = paintBoot(root, JSON.stringify(snap));
    expect(p.camera).toEqual({ x: 5, y: 6, z: 0.5 });
    const el = root.querySelector('[data-jk="board-boot"]')!;
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.jk-boot-world')!.getAttribute('style')).toContain('translate(5px, 6px) scale(0.5)');
    const shapes = el.querySelectorAll('.jk-boot-item');
    expect(shapes).toHaveLength(4);
    const note = el.querySelector<HTMLElement>('[data-id="s"]')!;
    expect(note.dataset.k).toBe('n');
    expect(note.style.transform).toMatch(/^translate\(300px(, 0px)?\)$/);
    expect(note.textContent).toBe('Call the bank');
    p.dispose();
    expect(root.querySelector('[data-jk="board-boot"]')).toBeNull();
    p.dispose();
  });
  it('draws an older snapshot with a stored rotation straight', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const old = { ...snap, items: snap.items.map((x) => (x.id === 's' ? { ...x, r: 3 } : x)) };
    const p = paintBoot(root, JSON.stringify(old));
    expect(root.querySelector<HTMLElement>('[data-id="s"]')!.style.transform).not.toContain('rotate');
    p.dispose();
  });
  it('fits the shapes when there is no camera, fades out on request, paints an empty board without a snapshot', () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    const p = paintBoot(root, { ...snap, cam: null }, { viewport: { w: 1000, h: 800 } });
    expect(p.camera.z).toBeGreaterThan(0);
    expect(p.camera.z).toBeLessThanOrEqual(0.9);
    p.dispose(true);
    expect(p.el.hasAttribute('data-leaving')).toBe(true);
    vi.advanceTimersByTime(250);
    expect(root.childElementCount).toBe(0);
    vi.useRealTimers();
    const empty = paintBoot(root, null);
    expect(empty.el.querySelectorAll('.jk-boot-item')).toHaveLength(0);
    expect(empty.el.querySelector('.jk-grid')).not.toBeNull();
  });
  it('stays free of React and heavy imports', () => {
    const src = readFileSync(resolve(import.meta.dirname, 'paint.ts'), 'utf8');
    const imports = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    expect(imports).toEqual(['../core/types', '../core/geometry/grid']);
    expect(gzipSync(src).length).toBeLessThan(3000); // source with comments; the built file is smaller
  });
});
