import { describe, expect, it } from 'vitest';
import { formatDuration, MAX_DURATION, parseDuration } from './duration';

describe('parseDuration (ported from focus/duration.test.js)', () => {
  it('reads typed timer durations', () => {
    expect(parseDuration('45')).toBe(45 * 60);
    expect(parseDuration(' 45:30 ')).toBe(45 * 60 + 30);
    expect(parseDuration('1:30:00')).toBe(5400);
    expect(parseDuration('1h30')).toBe(5400);
    expect(parseDuration('1h 30m')).toBe(5400);
    expect(parseDuration('25m')).toBe(1500);
    expect(parseDuration('90s')).toBe(90);
    expect(parseDuration('1.5h')).toBe(5400);
    expect(parseDuration('5 min')).toBe(300);
  });
  it('applies limits and rejects nonsense', () => {
    expect(parseDuration('200')).toBe(MAX_DURATION);
    expect(parseDuration('0')).toBeNull();
    expect(parseDuration('abc')).toBeNull();
    expect(parseDuration('10:75')).toBeNull();
    expect(parseDuration('5 apples')).toBeNull();
    expect(parseDuration('')).toBeNull();
  });
  it('takes a custom maximum', () => {
    expect(parseDuration('90', 600)).toBe(600);
  });
});

describe('formatDuration', () => {
  it('pads minutes and seconds', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(25 * 60)).toBe('25:00');
    expect(formatDuration(MAX_DURATION)).toBe('99:59');
  });
});
