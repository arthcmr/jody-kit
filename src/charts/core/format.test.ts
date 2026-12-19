import { describe, expect, it } from 'vitest';
import { MISSING, formatDate, formatDelta, formatValue } from './format';

describe('formatValue: durations and ratios', () => {
  it('writes months, days and minutes with a short spaced suffix and one decimal under 100', () => {
    expect(formatValue(17.44, 'months')).toBe('17.4 mo');
    expect(formatValue(18, 'months')).toBe('18 mo');
    expect(formatValue(60, 'days')).toBe('60 d');
    expect(formatValue(47, 'minutes')).toBe('47 min');
    expect(formatValue(123.6, 'days')).toBe('124 d');
    expect(formatValue(-2.25, 'months')).toBe('-2.3 mo');
    expect(formatValue(0, 'days')).toBe('0 d');
  });
  it('never abbreviates a duration', () => {
    expect(formatValue(12000, 'days')).toBe('12,000 d');
  });
  it('writes a ratio as a multiple', () => {
    expect(formatValue(2.2176, 'ratio')).toBe('2.2x');
    expect(formatValue(14.4, 'ratio')).toBe('14x');
  });
  it('keeps the missing glyph for missing durations', () => {
    expect(formatValue(null, 'months')).toBe(MISSING);
    expect(formatValue(Number.NaN, 'days')).toBe(MISSING);
  });
  it('follows the locale', () => {
    expect(formatValue(17.44, 'months', null, { locale: 'de-DE' })).toBe('17,4 mo');
  });
});

describe('formatDate', () => {
  const t = Date.UTC(2026, 0, 16, 20); // Friday January 16 2026, noon Pacific
  const pt = { timeZone: 'America/Los_Angeles' };
  it('writes each style', () => {
    expect(formatDate(t, 'day', pt)).toBe('Jan 16');
    expect(formatDate(t, 'weekday', pt)).toBe('Fri, Jan 16');
    expect(formatDate(t, 'dow', pt)).toBe('Fri');
    expect(formatDate(t, 'monthYear', pt)).toBe('Jan 2026');
    expect(formatDate(t, 'full', pt)).toBe('Jan 16, 2026');
  });
  it('uses the zone it is given', () => {
    expect(formatDate(Date.UTC(2026, 0, 16, 2), 'day', pt)).toBe('Jan 15');
    expect(formatDate(Date.UTC(2026, 0, 16, 2), 'day', { timeZone: 'UTC' })).toBe('Jan 16');
  });
  it('uses the locale and survives a missing time', () => {
    expect(formatDate(t, 'monthYear', { ...pt, locale: 'de-DE' })).toBe('Jan. 2026');
    expect(formatDate(null)).toBe(MISSING);
    expect(formatDate(Number.NaN, 'full')).toBe(MISSING);
  });
});

describe('formatDelta', () => {
  it('signs the change and leaves zero unsigned', () => {
    expect(formatDelta(84000, 'money')).toBe('+$84K');
    expect(formatDelta(-1.94, 'months')).toBe('-1.9 mo');
    expect(formatDelta(0, 'percent')).toBe('0%');
    expect(formatDelta(12.2, 'percent')).toBe('+12%');
  });
  it('writes a difference of percentages in points', () => {
    expect(formatDelta(2.5, 'percent', null, { points: true })).toBe('+2.5 pts');
    expect(formatDelta(-11.07, 'percent', null, { points: true })).toBe('-11.07 pts');
  });
  it('survives a missing change', () => {
    expect(formatDelta(null)).toBe(MISSING);
    expect(formatDelta(undefined, 'money')).toBe(MISSING);
  });
});
