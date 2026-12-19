import { describe, expect, it } from 'vitest';
import {
  CAL,
  addMonths,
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
  gridDays,
  placeOn,
  setMonthOps,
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
    expect(placeOn(c, '2026-12', { w: 160, h: 112 }, { date: '2026-12-01', dx: 0, dy: 0 })).toEqual({
      x: 24 + 388 + 6,
      y: 130 + 26,
    });
    expect(placeOn(c, '2026-12', { w: 160, h: 112 }, { date: '2026-12-01', dx: 999, dy: 999 })!.x).toBe(
      24 + 388 + 188 - 160 - 6,
    );
    expect(placeOn(c, '2026-12', {}, { date: '2030-01-01', dx: 0, dy: 0 })).toBeNull();
  });
  it('another month brings its notes and sends the rest away; resize keeps them on their days', () => {
    const w = new World([
      cal(),
      mk('a', 'sticky', 0, 0, 160, 112, { data: { cal: { id: 'C', date: '2027-01-05', dx: 8, dy: 30 } } }),
      mk('b', 'sticky', 0, 0, 160, 112, { data: { cal: { id: 'C', date: '2026-12-10', dx: 8, dy: 30 } } }),
      mk('o', 'sticky', 0, 0, 160, 112, { data: { cal: { id: 'Other', date: '2026-12-10', dx: 8, dy: 30 } } }),
    ]);
    w.apply(setMonthOps(w.get('C'), '2027-02', w.all()));
    expect(w.get('C').data.month).toBe('2027-02');
    expect(w.get('a').data.calAway).toBe(true);
    expect(w.get('b').data.calAway).toBe(true);
    expect(w.get('o').data.calAway).toBeUndefined();
    w.apply(setMonthOps(w.get('C'), '2027-01', w.all()));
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
