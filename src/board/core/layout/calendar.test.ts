import { describe, expect, it } from 'vitest';
import {
  CAL,
  VIEWS,
  addDays,
  addMonths,
  anchorOf,
  calCarried,
  calCellBox,
  calDayAt,
  calDayRect,
  calDropOps,
  calLeaveOps,
  calPoint,
  calRelayoutOps,
  calendarDropTarget,
  dueNotes,
  daysOf,
  gridDays,
  monthBox,
  notesByDay,
  placeOn,
  setMonthOps,
  setViewOps,
  stepAnchor,
  viewLabel,
  calViewOf,
  weekStart,
  weeksOf,
  ymOf,
  ymd,
} from './calendar';
import { World, mk } from './testWorld';

const cal = () => mk('C', 'calendar', 0, 0, CAL.w, CAL.h, { data: { month: '2026-12' } });

describe('month grid', () => {
  it('shows 42 days from the Sunday on or before the 1st', () => {
    const d = gridDays('2026-12');
    expect(d).toHaveLength(42);
    expect(d[0]).toBe('2026-11-29');
    expect(d[2]).toBe('2026-12-01');
    expect(d[41]).toBe('2027-01-09');
    expect(gridDays('2026-02')[0]).toBe('2026-02-01');
    expect(weeksOf('2026-12')).toHaveLength(6);
    expect(weeksOf('2026-12')[3]![5]).toBe('2026-12-25');
  });
  it('moves by months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-05', 14)).toBe('2027-07');
  });
  it('formats local dates', () => {
    const d = new Date(2026, 11, 18, 10);
    expect(ymd(d)).toBe('2026-12-18');
    expect(ymOf(d)).toBe('2026-12');
  });
  it('day cells, hit test and world rects', () => {
    const b = calCellBox({ w: 1400, h: 1040 }, 0);
    expect(b.x).toBe(24);
    expect(b.y).toBe(130);
    expect(b.w).toBe(188);
    expect(b.h).toBeCloseTo((1040 - 96 - 34 - 24 - 30) / 6);
    expect(calCellBox({ w: 1400, h: 1040 }, 8).x).toBe(24 + 194);
    const c = { x: 100, y: 100, w: 1400, h: 1040 };
    expect(calDayAt(c, { x: 100 + 24 + 10, y: 100 + 130 + 10 })).toBe(0);
    expect(calDayAt(c, { x: 100 + 24, y: 100 + 130 + 10 })).toBe(-1);
    expect(calDayAt(c, { x: 0, y: 0 })).toBe(-1);
    expect(calDayRect(c, 1)).toMatchObject({ x: 100 + 24 + 194, y: 230 });
    expect(calPoint({ x: 0, y: 0, w: 160, h: 112 })).toEqual({ x: 80, y: 20 });
  });
});

describe('notes on days', () => {
  it('a note let go on a day gets the date and its offset; leaving clears it', () => {
    const w = new World([cal(), mk('n', 'sticky', 24 + 194 * 2 + 10, 130 + 20, 160, 112)]);
    w.apply(calDropOps(w.get('C'), w.get('n'), 2));
    expect(w.get('n').data).toEqual({ cal: { id: 'C', date: '2026-12-01', dx: 10, dy: 20 }, calAway: false });
    expect(calLeaveOps(w.get('n'), 'C')).toEqual([]);
    w.apply(calLeaveOps(w.get('n')));
    expect(w.get('n').data.cal).toBeNull();
    expect(calLeaveOps(mk('x', 'sticky', 0, 0, 1, 1))).toEqual([]);
  });
  it('keeps fired when the day does not change', () => {
    const n = mk('n', 'sticky', 24 + 388, 130, 160, 112, {
      data: { cal: { id: 'C', date: '2026-12-01', dx: 0, dy: 0, fired: '2026-12-01' } },
    });
    const op = calDropOps(cal(), n, 2)[0]!;
    expect(op.op === 'patch' && (op.data!.cal as { fired?: string }).fired).toBe('2026-12-01');
    const op2 = calDropOps(cal(), n, 3)[0]!;
    expect(op2.op === 'patch' && (op2.data!.cal as { fired?: string }).fired).toBeUndefined();
  });
  it('places notes on their day, clamped inside, or null when not shown', () => {
    const c = { x: 0, y: 0, w: 1400, h: 1040 };
    expect(placeOn(c, { month: '2026-12' }, { w: 160, h: 112 }, { date: '2026-12-01', dx: 0, dy: 0 })).toEqual({
      x: 24 + 388 + 6,
      y: 130 + 26,
    });
    expect(placeOn(c, { month: '2026-12' }, { w: 160, h: 112 }, { date: '2026-12-01', dx: 999, dy: 999 })!.x).toBe(
      24 + 388 + 188 - 160 - 6,
    );
    expect(placeOn(c, { month: '2026-12' }, {}, { date: '2030-01-01', dx: 0, dy: 0 })).toBeNull();
  });
  it('another month brings its notes and sends the rest away; resize keeps them on their days', () => {
    const w = new World([
      cal(),
      mk('a', 'sticky', 0, 0, 160, 112, { data: { cal: { id: 'C', date: '2027-01-05', dx: 8, dy: 30 } } }),
      mk('b', 'sticky', 0, 0, 160, 112, { data: { cal: { id: 'C', date: '2026-12-10', dx: 8, dy: 30 } } }),
      mk('o', 'sticky', 0, 0, 160, 112, { data: { cal: { id: 'Other', date: '2026-12-10', dx: 8, dy: 30 } } }),
    ]);
    w.apply(setMonthOps(w.get('C'), '2027-02', w.all()));
    expect(w.get('C').data).toMatchObject({ view: 'month', day: '2027-02-01', month: '2027-02' });
    expect(w.get('a').data.calAway).toBe(true);
    expect(w.get('b').data.calAway).toBe(true);
    expect(w.get('o').data.calAway).toBeUndefined();
    w.apply(setMonthOps(w.get('C'), '2027-01', w.all(), '2027-01-03'));
    expect(w.get('C').data.day).toBe('2027-01-03'); // the current month opens on today
    expect(w.get('a').data.calAway).toBe(false);
    expect(calCarried(w.get('C'), w.all()).map((o) => o.id)).toEqual(['a']); // Dec 10 is not on January's grid
    const ops = calRelayoutOps(w.get('C'), { x: 0, y: 0, w: 2000, h: 1040 }, w.all());
    expect(ops.every((o) => o.op === 'patch' && o.id !== 'C')).toBe(true);
  });
  it('due notes: past days, or today from 9', () => {
    const items = [
      mk('p', 'sticky', 0, 0, 1, 1, { data: { text: 'x', cal: { id: 'C', date: '2026-12-17', dx: 0, dy: 0 } } }),
      mk('t', 'sticky', 0, 0, 1, 1, { data: { text: 'y', cal: { id: 'C', date: '2026-12-18', dx: 0, dy: 0 } } }),
      mk('f', 'sticky', 0, 0, 1, 1, {
        data: { text: 'z', cal: { id: 'C', date: '2026-12-17', dx: 0, dy: 0, fired: '2026-12-17' } },
      }),
      mk('e', 'sticky', 0, 0, 1, 1, { data: { text: ' ', cal: { id: 'C', date: '2026-12-17', dx: 0, dy: 0 } } }),
    ];
    expect(dueNotes(items, new Date(2026, 11, 18, 8)).map((o) => o.id)).toEqual(['p']);
    expect(dueNotes(items, new Date(2026, 11, 18, 9)).map((o) => o.id)).toEqual(['p', 't']);
  });
});

describe('calendarDropTarget', () => {
  it('lights the day under the note, the day is the slot', () => {
    const t = calendarDropTarget();
    const w = new World([cal(), mk('n', 'sticky', 24 + 388 + 10, 140, 160, 112), mk('f', 'frame', 0, 0, 1, 1)]);
    expect(t.accepts([w.get('n')], w.ctx('C'))).toBe(true);
    expect(t.accepts([w.get('f')], w.ctx('C'))).toBe(false);
    expect(t.over!([w.get('n')], { x: 0, y: 0 }, w.ctx('C'))).toMatchObject({
      slot: '2026-12-01',
      tone: 'accept',
      rect: { x: 24 + 388, y: 130 },
    });
    expect(t.over!([{ ...w.get('n'), y: 0 }], { x: 0, y: 0 }, w.ctx('C'))).toBeNull();
    expect(t.over!([], { x: 0, y: 0 }, w.ctx('C'))).toBeNull();
    w.apply(t.drop([w.get('n')], { x: 0, y: 0 }, w.ctx('C')));
    expect((w.get('n').data.cal as { date: string }).date).toBe('2026-12-01');
    w.apply(t.drop([{ ...w.get('n'), y: 0 }], { x: 0, y: 0 }, w.ctx('C')));
    expect(w.get('n').data.cal).toBeNull();
    expect(t.out!(w.get('n'), w.ctx('C'))).toEqual([]);
  });
});

describe('D-118: year, month, week and day views', () => {
  const base = { x: 0, y: 0, w: 1400, h: 1040 };
  const T = '2026-12-18';
  const wk = { view: 'week', day: '2026-12-18' };
  const day = { view: 'day', day: '2026-12-18' };
  const yr = { view: 'year', day: '2026-12-18' };
  it('names the four views and falls back to month', () => {
    expect([...VIEWS]).toEqual(['year', 'month', 'week', 'day']);
    expect(calViewOf({ view: 'week' })).toBe('week');
    expect(calViewOf({ view: 'decade' })).toBe('month');
    expect(calViewOf({})).toBe('month');
    expect(calViewOf(null)).toBe('month');
  });
  it('an older calendar keeps its month; the current month anchors on today', () => {
    expect(anchorOf({ month: '2025-03' }, T)).toBe('2025-03-01');
    expect(anchorOf({ month: '2026-12' }, T)).toBe(T);
    expect(anchorOf({ month: '2026-12', day: '2026-12-02' }, T)).toBe('2026-12-02');
    expect(anchorOf({ day: 'soon' }, T)).toBe(T);
  });
  it('week days start on Sunday and a week column is the whole height', () => {
    expect(weekStart('2026-12-18')).toBe('2026-12-13');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysOf(wk, T)).toEqual([
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      T,
      '2026-12-19',
    ]);
    const b = calCellBox(base, 5, 'week');
    expect(b.h).toBe(1040 - CAL.head - CAL.week - CAL.pad);
    expect(calDayAt(base, { x: b.x + 5, y: b.y + b.h - 5 }, wk)).toBe(5);
    expect(placeOn(base, wk, { w: 160, h: 112 }, { date: T, dx: 10, dy: 30 })).not.toBeNull();
    expect(placeOn(base, wk, { w: 160, h: 112 }, { date: '2026-12-20', dx: 0, dy: 0 })).toBeNull();
  });
  it('day is one cell; year has no cells and no dropping', () => {
    expect(daysOf(day, T)).toEqual([T]);
    expect(calDayAt(base, { x: 700, y: 600 }, day)).toBe(0);
    expect(calCellBox(base, 0, 'day').w).toBe(1400 - CAL.pad * 2);
    expect(daysOf(yr, T)).toEqual([]);
    expect(calDayAt(base, { x: 700, y: 600 }, yr)).toBe(-1);
    const m0 = monthBox(base, 0);
    const m11 = monthBox(base, 11);
    expect(m0.x).toBe(CAL.pad);
    expect(m11.x + m11.w).toBeCloseTo(1400 - CAL.pad);
    expect(m11.y + m11.h).toBeCloseTo(1040 - CAL.pad);
  });
  it('steps a year, a month, a week or a day', () => {
    expect(stepAnchor(yr, 1, T)).toBe('2027-12-01');
    expect(stepAnchor(yr, -1, T)).toBe('2025-12-01');
    expect(stepAnchor(wk, -1, T)).toBe('2026-12-11');
    expect(stepAnchor(day, 1, T)).toBe('2026-12-19');
    expect(stepAnchor({ view: 'month', day: '2026-01-31', month: '2026-01' }, 1, T)).toBe('2026-02-01');
    expect(stepAnchor({ view: 'month', day: '2026-12-18' }, 1, T)).toBe('2027-01-01');
  });
  it('labels in the given locale, in UTC', () => {
    expect(viewLabel(yr, 'en-US', T)).toBe('2026');
    expect(viewLabel({ view: 'month', month: '2026-12' }, 'en-US', T)).toBe('December 2026');
    expect(viewLabel(wk, 'en-US', T)).toMatch(/13.*19, 2026/);
    expect(viewLabel({ view: 'week', day: '2026-12-30' }, 'en-US', T)).toMatch(/Dec 27, 2026.*Jan 2, 2027/);
    expect(viewLabel(day, 'en-US', T)).toBe('Friday, December 18, 2026');
    expect(viewLabel(day, 'pt-BR', T)).toMatch(/sexta-feira, 18 de dezembro de 2026/);
  });
  it('setViewOps: week brings its notes, year sends all away, month stays in step with day', () => {
    const w = new World([
      mk('C', 'calendar', 0, 0, 1400, 1040, { data: { view: 'month', day: T, month: '2026-12' } }),
      mk('a', 'sticky', 0, 0, 160, 112, { data: { cal: { id: 'C', date: '2026-12-16', dx: 8, dy: 30 } } }),
      mk('b', 'sticky', 0, 0, 160, 112, { data: { cal: { id: 'C', date: '2026-12-02', dx: 8, dy: 30 } } }),
    ]);
    w.apply(setViewOps(w.get('C'), 'week', T, w.all()));
    expect(w.get('C').data).toMatchObject({ view: 'week', day: T, month: '2026-12' });
    expect(w.get('a').data.calAway).toBe(false);
    expect(w.get('b').data.calAway).toBe(true);
    const col = calCellBox(base, 3, 'week');
    expect(w.get('a').x).toBeGreaterThan(col.x);
    expect(w.get('a').x).toBeLessThan(col.x + col.w);
    w.apply(setViewOps(w.get('C'), 'year', undefined, w.all()));
    expect(w.get('C').data).toMatchObject({ view: 'year', day: T });
    expect(w.get('a').data.calAway).toBe(true);
    expect(w.get('b').data.calAway).toBe(true);
    expect(calCarried(w.get('C'), w.all())).toEqual([]);
    expect(notesByDay(w.all(), 'C')).toEqual({ '2026-12-16': 1, '2026-12-02': 1 });
    w.apply(setViewOps(w.get('C'), 'day', '2026-12-02', w.all()));
    expect(w.get('C').data.month).toBe('2026-12');
    expect(w.get('b').data.calAway).toBe(false);
    expect(w.get('a').data.calAway).toBe(true);
  });
  it('drops work in week and day views, and resize keeps the view', () => {
    const t = calendarDropTarget(T);
    const col = calCellBox(base, 2, 'week');
    const w = new World([
      mk('C', 'calendar', 0, 0, 1400, 1040, { data: wk }),
      mk('n', 'sticky', col.x + 10, col.y + 300, 160, 112),
    ]);
    expect(t.over!([w.get('n')], { x: 0, y: 0 }, w.ctx('C'))).toMatchObject({ slot: '2026-12-15', tone: 'accept' });
    w.apply(t.drop([w.get('n')], { x: 0, y: 0 }, w.ctx('C')));
    expect(w.get('n').data.cal).toMatchObject({ id: 'C', date: '2026-12-15', dx: 10, dy: 300 });
    const ops = calRelayoutOps(w.get('C'), { x: 0, y: 0, w: 1800, h: 1040 }, w.all(), T);
    expect(ops.every((o) => o.op === 'patch' && o.id === 'n')).toBe(true);
    const wy = new World([mk('C', 'calendar', 0, 0, 1400, 1040, { data: yr }), mk('n', 'sticky', 700, 600, 160, 112)]);
    expect(t.over!([wy.get('n')], { x: 0, y: 0 }, wy.ctx('C'))).toBeNull();
  });
});
