import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  clampISO,
  dateOrder,
  datePlaceholder,
  diffDays,
  endOfMonth,
  formatDate,
  formatMonth,
  formatTime,
  fromISO,
  isISO,
  makeISO,
  minutesToTime,
  monthMatrix,
  parseDateInput,
  parseTimeInput,
  startOfWeek,
  timeToMinutes,
  toISO,
  weekday,
  weekdayNames,
} from './dateMath';

describe('ISO dates', () => {
  it('validates real days only', () => {
    expect(isISO('2026-12-18')).toBe(true);
    expect(isISO('2026-02-30')).toBe(false);
    expect(isISO('2026-2-3')).toBe(false);
    expect(makeISO(2024, 1, 29)).toBe('2024-02-29');
    expect(makeISO(2025, 1, 29)).toBeNull();
    expect(toISO(fromISO('2026-12-18')!)).toBe('2026-12-18');
  });
  it('adds days and months across edges', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-01-15', -2)).toBe('2025-11-15');
    expect(endOfMonth('2024-02-10')).toBe('2024-02-29');
    expect(diffDays('2026-12-18', '2026-12-25')).toBe(7);
  });
  it('finds weeks for either start day', () => {
    expect(weekday('2026-12-18')).toBe(5);
    expect(startOfWeek('2026-12-18', 0)).toBe('2026-12-13');
    expect(startOfWeek('2026-12-18', 1)).toBe('2026-12-14');
    expect(startOfWeek('2026-12-13', 1)).toBe('2026-12-07');
  });
  it('clamps', () => {
    expect(clampISO('2026-01-01', '2026-02-01', '2026-03-01')).toBe('2026-02-01');
    expect(clampISO('2026-05-01', '2026-02-01', '2026-03-01')).toBe('2026-03-01');
    expect(clampISO('2026-02-15', null, undefined)).toBe('2026-02-15');
  });
});

describe('monthMatrix', () => {
  it('has six rows of seven, starting on the chosen weekday', () => {
    for (const ws of [0, 1] as const) {
      const m = monthMatrix(2026, 11, ws);
      expect(m).toHaveLength(6);
      m.forEach((r) => expect(r).toHaveLength(7));
      expect(weekday(m[0]![0]!)).toBe(ws);
      expect(m.flat()).toContain('2026-12-01');
      expect(m.flat()).toContain('2026-12-31');
    }
    expect(monthMatrix(2026, 11, 0)[0]![0]).toBe('2026-11-29');
  });
});

describe('Intl helpers', () => {
  it('names weekdays from the week start', () => {
    expect(weekdayNames('en-US', 0, 'short')[0]).toBe('Sun');
    expect(weekdayNames('en-US', 1, 'short')[0]).toBe('Mon');
    expect(weekdayNames('en-US', 1, 'short')[6]).toBe('Sun');
  });
  it('formats in the locale', () => {
    expect(formatMonth('en-US', 2026, 11)).toBe('December 2026');
    expect(formatDate('2026-12-18', 'en-US')).toBe('12/18/2026');
    expect(formatDate('2026-12-18', 'de-DE')).toBe('18.12.2026');
    expect(datePlaceholder('en-US')).toBe('MM/DD/YYYY');
    expect(dateOrder('en-GB')).toEqual(['d', 'm', 'y']);
    expect(formatTime('21:30', 'en-US', true)).toMatch(/9:30\sPM/);
    expect(formatTime('21:30', 'en-US', false)).toBe('21:30');
    expect(formatTime('bad')).toBe('');
  });
});

describe('parseDateInput', () => {
  const now = new Date(2026, 5, 15);
  it('reads ISO and locale-ordered numbers', () => {
    expect(parseDateInput('2026-12-18', 'en-US', now)).toBe('2026-12-18');
    expect(parseDateInput('12/18/2026', 'en-US', now)).toBe('2026-12-18');
    expect(parseDateInput('18/12/2026', 'en-GB', now)).toBe('2026-12-18');
    expect(parseDateInput('18.12.2026', 'de-DE', now)).toBe('2026-12-18');
    expect(parseDateInput('12/18/26', 'en-US', now)).toBe('2026-12-18');
    expect(parseDateInput('12/18', 'en-US', now)).toBe('2026-12-18');
  });
  it('reads month names', () => {
    expect(parseDateInput('Dec 18 2026', 'en-US', now)).toBe('2026-12-18');
    expect(parseDateInput('18 December 2026', 'en-US', now)).toBe('2026-12-18');
    expect(parseDateInput('December 18', 'en-US', now)).toBe('2026-12-18');
  });
  it('rejects nonsense and impossible days', () => {
    for (const bad of ['', 'x', '13/40/2026', '02/30/2026', '1/2/3/4', 'Foo 12 2026'])
      expect(parseDateInput(bad, 'en-US', now)).toBeNull();
  });
});

describe('times', () => {
  it('parses common forms', () => {
    expect(parseTimeInput('9')).toBe('09:00');
    expect(parseTimeInput('930')).toBe('09:30');
    expect(parseTimeInput('9:30')).toBe('09:30');
    expect(parseTimeInput('9:30 pm')).toBe('21:30');
    expect(parseTimeInput('12am')).toBe('00:00');
    expect(parseTimeInput('12 pm')).toBe('12:00');
    expect(parseTimeInput('21:30')).toBe('21:30');
    expect(parseTimeInput('9p')).toBe('21:00');
  });
  it('rejects invalid times', () => {
    for (const bad of ['', '25:00', '9:75', '13pm', '0am', 'noon']) expect(parseTimeInput(bad)).toBeNull();
  });
  it('converts minutes', () => {
    expect(timeToMinutes('09:30')).toBe(570);
    expect(minutesToTime(570)).toBe('09:30');
    expect(minutesToTime(-15)).toBe('23:45');
    expect(minutesToTime(1445)).toBe('00:05');
  });
});
