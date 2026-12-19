import { describe, expect, it } from 'vitest';
import { memoryStorage, readJson } from './storage';

describe('memoryStorage', () => {
  it('stores, reads and removes values', () => {
    const s = memoryStorage({ a: '1' });
    expect(s.get('a')).toBe('1');
    s.set('b', '2');
    expect(s.get('b')).toBe('2');
    s.remove('a');
    expect(s.get('a')).toBeNull();
  });
  it('keeps separate instances isolated', () => {
    const a = memoryStorage();
    const b = memoryStorage();
    a.set('k', 'v');
    expect(b.get('k')).toBeNull();
  });
  it('readJson falls back on bad JSON', () => {
    const s = memoryStorage({ x: '{bad', y: '[1]' });
    expect(readJson(s, 'x', 0)).toBe(0);
    expect(readJson(s, 'y', [])).toEqual([1]);
    expect(readJson(s, 'z', 'f')).toBe('f');
  });
});
