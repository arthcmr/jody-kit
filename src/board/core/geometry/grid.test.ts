import { describe, expect, it } from 'vitest';
import { GRID, gridLevel, gridStyle } from './grid';

describe('grid (ported from lib/grid.test.js)', () => {
  it('zoomed out, dots stay 10 to 20 px apart on screen', () => {
    for (const z of [0.99, 0.7, 0.5, 0.26, 0.1, 0.05, 0.02]) {
      const { s } = gridLevel(z);
      expect(s > 10 && s <= 20, `z ${z} -> ${s}`).toBe(true);
    }
  });

  it('dots sit on world multiples of the grid at every level', () => {
    for (const z of [0.9, 0.3, 0.04]) {
      const { s } = gridLevel(z);
      const world = s / z;
      expect(Math.abs(world / GRID - Math.round(world / GRID))).toBeLessThan(1e-9);
    }
  });

  it('from 100% the grid scales with the zoom and has one layer', () => {
    const g = gridStyle({ x: 0, y: 0, z: 2 });
    expect(g.backgroundSize).toBe(`${GRID * 2}px ${GRID * 2}px`);
    expect(g.backgroundImage.split('radial-gradient').length - 1).toBe(1);
    const o = gridStyle({ x: 0, y: 0, z: 0.5 });
    expect(o.backgroundImage.split('radial-gradient').length - 1).toBe(1);
  });

  it('the legacy 22 px grid behind the flag', () => {
    const g = gridStyle({ x: 3, y: 4, z: 1 }, false);
    expect(g.backgroundSize).toBe('22px 22px');
    expect(g.backgroundPosition).toBe('3px 4px');
  });
});
