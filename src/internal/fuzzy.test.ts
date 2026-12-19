import { describe, expect, it } from 'vitest';
import { fuzzyScore } from './fuzzy';

describe('fuzzyScore', () => {
  it('scores an empty query 0 and misses null', () => {
    expect(fuzzyScore('', { label: 'New sticky' })).toBe(0);
    expect(fuzzyScore('zzz', { label: 'New sticky' })).toBeNull();
  });
  it('ranks exact over prefix over word start over substring over scattered', () => {
    const exact = fuzzyScore('tidy', { label: 'tidy' })!;
    const prefix = fuzzyScore('tid', { label: 'Tidy the board' })!;
    const word = fuzzyScore('boa', { label: 'Tidy the board' })!;
    const sub = fuzzyScore('oar', { label: 'Tidy the board' })!;
    const scattered = fuzzyScore('tdb', { label: 'Tidy the board' })!;
    expect(exact).toBeGreaterThan(prefix);
    expect(prefix).toBeGreaterThan(word);
    expect(word).toBeGreaterThan(sub);
    expect(sub).toBeGreaterThan(scattered);
  });
  it('matches keywords, sub and group with lower weights', () => {
    expect(fuzzyScore('slack', { label: 'Delegate', keywords: ['slack'] })).toBeCloseTo(102);
    expect(fuzzyScore('widgets', { label: 'Add', group: 'Widgets' })).toBe(60);
    expect(fuzzyScore('weather', { label: 'Add', sub: 'Weather for a city' })).toBe(60);
  });
  it('requires every word to match and ignores accents', () => {
    expect(fuzzyScore('new zzz', { label: 'New sticky' })).toBeNull();
    expect(fuzzyScore('cafe', { label: 'Café list' })).toBe(100);
  });
});
