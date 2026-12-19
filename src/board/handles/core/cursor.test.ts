import { describe, expect, it } from 'vitest';
import { CURSOR_GLYPH_NAMES } from '../../../icons/cursorGlyphs';
import { RZ, buildGlyph, createCursorCache, cursorUrl, glyphLook, groupOf, rotBucket } from './cursor';

describe('glyph tables', () => {
  it('every resize spec names a real glyph', () => {
    for (const mode of ['both', 'out', 'in'] as const)
      for (const z of ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'])
        expect(CURSOR_GLYPH_NAMES).toContain(RZ[mode][z]![0]);
  });
  it('groupOf sorts glyphs into text, base and arrow', () => {
    expect(groupOf('text1')).toBe('text');
    expect(groupOf('grab')).toBe('base');
    expect(groupOf('resizeNs')).toBe('arrow');
  });
});

describe('glyphLook', () => {
  it('is black by default', () => {
    const L = glyphLook('arrow', {});
    expect(L.col).toBe('black');
    expect(L.glowOp).toBe(0);
    expect(L.size).toBe(1);
  });
  it('blue turns the glow on; a custom colour given as a CSS variable falls back to black', () => {
    expect(glyphLook('arrow', { arrowCol: 'blue' }).glowOp).toBe(1);
    expect(glyphLook('base', { baseCol: 'custom', baseHex: 'var(--acc)' }).col).toBe('black');
  });
  it('blue reads the accent when one is given (C5), the palette cursor blue without; a CSS variable is ignored', () => {
    expect(glyphLook('arrow', { arrowCol: 'blue' }, '#ff7e29')).toMatchObject({ hex: '#ff7e29', glow: '#ff7e29' });
    expect(glyphLook('arrow', { arrowCol: 'blue' }).hex.toLowerCase()).toBe('#1180ff');
    expect(glyphLook('arrow', { arrowCol: 'blue' }, 'var(--acc)').hex.toLowerCase()).toBe('#1180ff');
    // black stays black whatever the accent
    expect(glyphLook('arrow', { arrowCol: 'black' }, '#ff7e29').hex).toBe('black');
  });
  it('the cache keys on the accent', () => {
    const c = createCursorCache();
    const a = c.css(['resizeEw', 0, 0], { arrowCol: 'blue' }, '#ff7e29');
    const b = c.css(['resizeEw', 0, 0], { arrowCol: 'blue' }, '#0b99ff');
    expect(a).not.toBe(b);
    expect(c.size()).toBe(2);
  });
});

describe('buildGlyph', () => {
  it('builds an SVG with the hot spot inside it', () => {
    const g = buildGlyph('arrow', glyphLook('base', {}));
    expect(g.svg.startsWith('<svg')).toBe(true);
    expect(g.hx).toBeGreaterThan(0);
    expect(g.hy).toBeGreaterThan(0);
  });
  it('a turned glyph is square (room for any angle) and centred', () => {
    const g = buildGlyph('resizeNs', glyphLook('arrow', {}), 20);
    const w = +/width="([\d.]+)"/.exec(g.svg)![1]!;
    const h = +/height="([\d.]+)"/.exec(g.svg)![1]!;
    expect(w).toBe(h);
    expect(g.hx).toBeCloseTo(w / 2, 0);
  });
  it('native glow glyphs stay inside the 128 px cursor limit', () => {
    const g = buildGlyph('arrow', glyphLook('base', { baseCol: 'blue' }), 0, 0, 1, { native: true });
    expect(+/width="([\d.]+)"/.exec(g.svg)![1]!).toBeLessThanOrEqual(128);
    expect(g.svg).toContain('<filter');
  });
});

describe('cursor values', () => {
  it('rotBucket normalises to -180..179 in steps', () => {
    expect(rotBucket(0)).toBe(0);
    expect(rotBucket(181)).toBe(-179);
    expect(rotBucket(359)).toBe(-1);
    expect(rotBucket(13, 5)).toBe(15);
  });
  it('cursorUrl is a data URL with a hot spot and a fallback', () => {
    const v = cursorUrl({ svg: '<svg/>', hx: 3.4, hy: 4.6 }, 'grab');
    expect(v).toBe(`url("data:image/svg+xml,${encodeURIComponent('<svg/>')}") 3 5, grab`);
  });
  it('the cache builds once per glyph, angle bucket and look', () => {
    const c = createCursorCache(2);
    const a = c.css(['resizeNs', 10, 0], {});
    expect(c.css(['resizeNs', 10.4, 0], {})).toBe(a);
    expect(c.size()).toBe(1);
    c.css(['resizeNs', 30, 0], {});
    c.css(['resizeNs', 10, 0], { arrowCol: 'blue' });
    expect(c.size()).toBe(3);
    c.clear();
    expect(c.size()).toBe(0);
  });
  it('an upright glyph falls back to its native keyword, a turned resize arrow to move', () => {
    const c = createCursorCache();
    expect(c.css(['open', 0, 0], {})).toMatch(/, grab$/);
    expect(c.css(['resizeEw', 0, 0], {})).toMatch(/, ew-resize$/);
    expect(c.css(['resizeEw', 30, 0], {})).toMatch(/, move$/);
  });
  it('caches are per instance', () => {
    const a = createCursorCache();
    const b = createCursorCache();
    a.css(['arrow', 0, 0], {});
    expect(b.size()).toBe(0);
  });
});
