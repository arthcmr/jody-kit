import { describe, expect, it } from 'vitest';
import { hexToHsv, hsvToHex, readHex } from './colorMath';

describe('readHex', () => {
  it('reads 3 and 6 digit forms with or without a hash', () => {
    expect(readHex('#abc')).toBe('#AABBCC');
    expect(readHex('abc')).toBe('#AABBCC');
    expect(readHex('#aabbcc')).toBe('#AABBCC');
    expect(readHex('  0b99ff ')).toBe('#0B99FF');
  });
  it('rejects anything else', () => {
    for (const bad of ['', '#12', '#12345', '#1234567', 'ggg', '#gg0000', null, undefined, 12])
      expect(readHex(bad)).toBeNull();
  });
});

describe('hexToHsv and hsvToHex', () => {
  it('maps primaries and greys', () => {
    expect(hexToHsv('#FF0000')).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv('#00FF00').h).toBe(120);
    expect(hexToHsv('#0000FF').h).toBe(240);
    expect(hexToHsv('#000000')).toEqual({ h: 0, s: 0, v: 0 });
    expect(hexToHsv('#FFFFFF')).toEqual({ h: 0, s: 0, v: 1 });
    expect(hsvToHex({ h: 0, s: 0, v: 0.5 })).toBe('#808080');
  });
  it('round-trips every kind of color', () => {
    for (const hex of ['#0B99FF', '#FFE88C', '#FF5B14', '#161616', '#E7E0FF', '#12AB34', '#FEDCBA'])
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
  });
  it('wraps hue past 360 like 0', () => {
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe('#FF0000');
  });
});
