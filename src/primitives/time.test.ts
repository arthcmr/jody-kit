import { describe, expect, it } from 'vitest';
import { fmtTime, fmtUpdated } from './time';

const NOW = Date.UTC(2026, 10, 20, 18, 0, 0);
const PT = { locale: 'en-US', timeZone: 'America/Los_Angeles' };

describe('fmtTime', () => {
  it('formats clock time in the given zone', () => {
    expect(fmtTime(Date.UTC(2026, 10, 20, 17, 41), PT)).toMatch(/^9:41\sAM$/);
  });
});

describe('fmtUpdated', () => {
  it('returns an empty string for a missing time', () => {
    expect(fmtUpdated(0, NOW)).toBe('');
    expect(fmtUpdated(null, NOW)).toBe('');
    expect(fmtUpdated(undefined, NOW)).toBe('');
  });
  it('says just now under a minute, and clamps the future', () => {
    expect(fmtUpdated(NOW - 20_000, NOW)).toBe('just now');
    expect(fmtUpdated(NOW + 5 * 60_000, NOW)).toBe('just now');
  });
  it('counts minutes then hours', () => {
    expect(fmtUpdated(NOW - 3 * 60_000, NOW)).toBe('3m ago');
    expect(fmtUpdated(NOW - 59 * 60_000, NOW)).toBe('59m ago');
    expect(fmtUpdated(NOW - 60 * 60_000, NOW)).toBe('1h ago');
    expect(fmtUpdated(NOW - 5 * 3_600_000 - 59 * 60_000, NOW)).toBe('5h ago');
  });
  it('falls back to a short date after a day', () => {
    expect(fmtUpdated(NOW - 3 * 86_400_000, NOW, PT)).toBe('Nov 17');
  });
});
