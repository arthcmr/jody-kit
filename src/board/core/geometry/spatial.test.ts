import { describe, expect, it } from 'vitest';
import { createSpatialIndex } from './spatial';

describe('createSpatialIndex', () => {
  it('inserts, queries, updates and removes', () => {
    const ix = createSpatialIndex(100);
    ix.insert('a', { x: 0, y: 0, w: 50, h: 50 });
    ix.insert('b', { x: 250, y: 250, w: 300, h: 300 });
    ix.insert('c', { x: -500, y: -500, w: 10, h: 10 });
    expect(ix.size).toBe(3);
    expect(ix.query({ x: 0, y: 0, w: 1000, h: 1000 }).sort()).toEqual(['a', 'b']);
    expect(ix.queryPoint({ x: 25, y: 25 })).toEqual(['a']);
    expect(ix.queryPoint({ x: 50, y: 50 })).toEqual(['a']); // edges count
    expect(ix.queryPoint({ x: 75, y: 75 })).toEqual([]); // same cell, outside the box
    expect(ix.queryPoint({ x: 400, y: 400 })).toEqual(['b']);
    ix.update('a', { x: 400, y: 400, w: 10, h: 10 });
    expect(ix.queryPoint({ x: 25, y: 25 })).toEqual([]);
    expect(ix.queryPoint({ x: 405, y: 405 }).sort()).toEqual(['a', 'b']);
    expect(ix.get('a')).toEqual({ x: 400, y: 400, w: 10, h: 10 });
    ix.remove('b');
    ix.remove('missing');
    expect(ix.has('b')).toBe(false);
    expect(ix.queryPoint({ x: 405, y: 405 })).toEqual(['a']);
    ix.clear();
    expect(ix.size).toBe(0);
    expect(ix.query({ x: -1e6, y: -1e6, w: 2e6, h: 2e6 })).toEqual([]);
  });

  it('normalises negative sizes and bad cell sizes', () => {
    const ix = createSpatialIndex(0);
    ix.insert('n', { x: 100, y: 100, w: -50, h: -50 });
    expect(ix.get('n')).toEqual({ x: 50, y: 50, w: 50, h: 50 });
    expect(ix.queryPoint({ x: 60, y: 60 })).toEqual(['n']);
    expect(ix.query({ x: 100, y: 100, w: -10, h: -10 })).toEqual(['n']);
  });

  it('does not duplicate ids that span many cells', () => {
    const ix = createSpatialIndex(10);
    ix.insert('big', { x: 0, y: 0, w: 1000, h: 1000 });
    expect(ix.query({ x: 0, y: 0, w: 1000, h: 1000 })).toEqual(['big']);
  });
});
