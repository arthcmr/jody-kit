// Ported from jody-app lib/colors.test.js (node:test) to Vitest, plus the new strokeOf and sticker checks.
import { describe, expect, it } from 'vitest';
import {
  colorOf,
  isHex,
  stickyColor,
  stickyKey,
  strokeOf,
  STICKERS,
  STICKY_COLORS,
  STICKY_ORDER,
  SECTION_STROKES,
} from './colors';

describe('sticky palette', () => {
  it('D-57: ten palette colours in the picker order, white and lavender included', () => {
    expect(STICKY_ORDER).toHaveLength(10);
    for (const k of STICKY_ORDER) expect(STICKY_COLORS[k], k).toBeTruthy();
    expect(STICKY_ORDER.slice(4, 7)).toEqual(['sky', 'lavender', 'white']);
  });

  it('D-57: a custom #rrggbb colour gets an edge and readable ink', () => {
    expect(isHex('#714DBF')).toBe(true);
    expect(isHex('714DBF')).toBe(false);
    const dark = colorOf('#1a1a40')!;
    expect(dark.bg).toBe('#1a1a40');
    expect(dark.ink).toBe('#FFFFFF');
    const light = colorOf('#FFF4C2')!;
    expect(light.ink).not.toBe('#FFFFFF');
    expect(colorOf('nope')).toBeNull();
    expect(colorOf('toString')).toBeNull();
  });

  it('D-57: a sticky with a custom colour keeps it; others fall back to the defaults', () => {
    expect(stickyKey({ color: '#714DBF', colorSet: true })).toBe('#714DBF');
    expect(stickyColor({ color: '#714DBF', colorSet: true }).bg).toBe('#714dbf');
    expect(stickyKey({ color: '#714DBF' })).toBe('butter');
    expect(stickyKey({ color: 'lavender', colorSet: true })).toBe('lavender');
  });

  it('D-31: yellow for yours, light blue for Jody, unless stickyDefaults is off', () => {
    expect(stickyKey({})).toBe('butter');
    expect(stickyKey({ by: 'jody' })).toBe('sky');
    expect(stickyKey({ color: 'mint' })).toBe('butter');
    expect(stickyKey({ color: 'mint' }, { stickyDefaults: false })).toBe('mint');
    expect(stickyKey(null)).toBe('butter');
  });

  it('every palette entry has a fill, edge, ink and name', () => {
    for (const [k, c] of Object.entries(STICKY_COLORS)) {
      for (const f of [c.bg, c.edge, c.ink]) expect(f, k).toMatch(/^#[0-9A-F]{6}$/);
      expect(c.name).toBeTruthy();
    }
  });
});

describe('stickers and section strokes', () => {
  it('has the eight stickers', () => {
    expect(Object.keys(STICKERS)).toEqual(['thumbs', 'star', 'question', 'check', 'clock', 'flame', 'heart', 'eyes']);
  });
  it('strokeOf takes a hex, a name, or falls back to grey', () => {
    expect(strokeOf({ stroke: '#123ABC' })).toBe('#123ABC');
    expect(strokeOf({ stroke: 'blue' })).toBe('#0D99FF');
    expect(strokeOf({ tint: 'green' })).toBe('#14AE5C');
    expect(strokeOf({ stroke: 'nope' })).toBe(SECTION_STROKES.grey);
    expect(strokeOf(undefined)).toBe('var(--pline)');
  });
});
