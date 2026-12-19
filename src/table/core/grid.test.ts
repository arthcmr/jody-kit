// Selection, sizing, windowing, format and filter tests.
import { describe, expect, it } from 'vitest';
import {
  EMPTY_SELECTION,
  clampSelection,
  extendTo,
  inRange,
  isMultiCell,
  jump,
  moveBy,
  moveTo,
  selectAll,
  selectCell,
  selectColumn,
  selectColumns,
  selectRange,
  selectRow,
  selectRows,
  selectionRange,
} from './selection';
import { clampWidth, columnOffsets, columnWidth, dropSlot, resizeWidth, scrollIntoRange, slotToIndex } from './sizing';
import { computeWindow, fullWindow, pageRows } from './windowing';
import { formatCell } from './format';
import { filterRows, hasFilters, parseFilter } from './filter';

const B = { rows: 10, cols: 4 };

describe('selection', () => {
  it('empty, single, range', () => {
    expect(selectionRange(EMPTY_SELECTION)).toBeNull();
    const s = selectCell({ r: 2, c: 1 }, B);
    expect(selectionRange(s)).toEqual({ r0: 2, r1: 2, c0: 1, c1: 1 });
    expect(isMultiCell(selectionRange(s))).toBe(false);
    const e = extendTo(s, { r: 0, c: 3 }, B);
    expect(selectionRange(e)).toEqual({ r0: 0, r1: 2, c0: 1, c1: 3 });
    expect(inRange(selectionRange(e), 1, 2)).toBe(true);
    expect(inRange(selectionRange(e), 3, 2)).toBe(false);
    expect(extendTo(s, { r: 2, c: 1 }, B).anchor).toBeNull();
  });

  it('moveBy clamps without wrapping; nothing selected selects A1', () => {
    expect(moveBy(EMPTY_SELECTION, 1, 0, B).focus).toEqual({ r: 0, c: 0 });
    const s = selectCell({ r: 0, c: 0 }, B);
    expect(moveBy(s, -1, -1, B).focus).toEqual({ r: 0, c: 0 });
    expect(moveBy(selectCell({ r: 9, c: 3 }, B), 1, 1, B).focus).toEqual({ r: 9, c: 3 });
  });

  it('extend keeps the anchor; plain move collapses', () => {
    let s = selectCell({ r: 1, c: 1 }, B);
    s = moveBy(s, 1, 0, B, true);
    s = moveBy(s, 0, 1, B, true);
    expect(s).toEqual({ focus: { r: 2, c: 2 }, anchor: { r: 1, c: 1 } });
    expect(moveBy(s, 0, 1, B).anchor).toBeNull();
    expect(moveTo(s, { r: 1, c: 1 }, B, true).anchor).toBeNull();
  });

  it('jump goes to the table edge', () => {
    const s = selectCell({ r: 4, c: 2 }, B);
    expect(jump(s, 1, 0, B).focus).toEqual({ r: 9, c: 2 });
    expect(jump(s, 0, -1, B).focus).toEqual({ r: 4, c: 0 });
    expect(jump(s, -1, 0, B, true)).toEqual({ focus: { r: 0, c: 2 }, anchor: { r: 4, c: 2 } });
    expect(jump(EMPTY_SELECTION, 0, 1, B).focus).toEqual({ r: 0, c: 3 });
  });

  it('rows, columns, all', () => {
    expect(selectionRange(selectRow(3, B))).toEqual({ r0: 3, r1: 3, c0: 0, c1: 3 });
    expect(selectionRange(selectColumn(1, B))).toEqual({ r0: 0, r1: 9, c0: 1, c1: 1 });
    expect(selectionRange(selectAll(B))).toEqual({ r0: 0, r1: 9, c0: 0, c1: 3 });
    expect(selectAll({ rows: 0, cols: 3 })).toEqual(EMPTY_SELECTION);
    const r = extendTo(selectCell({ r: 2, c: 1 }, B), { r: 4, c: 1 }, B);
    expect(selectionRange(selectRows(r, B))).toEqual({ r0: 2, r1: 4, c0: 0, c1: 3 });
    expect(selectionRange(selectColumns(r, B))).toEqual({ r0: 0, r1: 9, c0: 1, c1: 1 });
    expect(selectRows(EMPTY_SELECTION, B)).toBe(EMPTY_SELECTION);
  });

  it('selectRange and clampSelection', () => {
    const s = selectRange({ r0: 1, r1: 3, c0: 0, c1: 2 }, B);
    expect(s.focus).toEqual({ r: 1, c: 0 });
    expect(selectionRange(s)).toEqual({ r0: 1, r1: 3, c0: 0, c1: 2 });
    expect(clampSelection(s, { rows: 2, cols: 1 })).toEqual({ focus: { r: 1, c: 0 }, anchor: { r: 1, c: 0 } });
    expect(clampSelection(s, { rows: 0, cols: 0 })).toEqual(EMPTY_SELECTION);
  });
});

describe('sizing', () => {
  it('widths and clamps', () => {
    expect(columnWidth({})).toBe(160);
    expect(clampWidth(10)).toBe(64);
    expect(clampWidth(2000)).toBe(900);
    expect(resizeWidth(160, 40)).toBe(200);
    expect(resizeWidth(160, 40, 2)).toBe(180);
    expect(resizeWidth(160, -500)).toBe(64);
  });

  it('offsets and drop slots', () => {
    const cols = [{ w: 100 }, { w: 200 }];
    expect(columnOffsets(cols)).toEqual({ lefts: [40, 140], total: 340 });
    expect(dropSlot(cols, 50)).toEqual({ slot: 0, lineX: 40 });
    expect(dropSlot(cols, 120)).toEqual({ slot: 1, lineX: 140 });
    expect(dropSlot(cols, 300)).toEqual({ slot: 2, lineX: 340 });
    expect(slotToIndex(0, 2)).toBe(1);
    expect(slotToIndex(2, 0)).toBe(0);
  });

  it('scrollIntoRange', () => {
    expect(scrollIntoRange(100, 200, 50, 34)).toBe(50);
    expect(scrollIntoRange(100, 200, 50, 34, 36)).toBe(14);
    expect(scrollIntoRange(100, 200, 290, 34)).toBe(124);
    expect(scrollIntoRange(100, 200, 150, 34)).toBe(100);
  });
});

describe('windowing', () => {
  it('draws the visible rows plus overscan', () => {
    const w = computeWindow({ count: 5000, rowHeight: 34, scrollTop: 3400, viewportHeight: 340, overscan: 5 });
    expect(w).toEqual({ start: 95, end: 115, padTop: 95 * 34, padBottom: (5000 - 115) * 34, total: 170000 });
  });

  it('clamps at the ends and handles empty or unknown viewports', () => {
    expect(computeWindow({ count: 10, rowHeight: 34, scrollTop: 0, viewportHeight: 340, overscan: 2 }).start).toBe(0);
    const end = computeWindow({ count: 100, rowHeight: 10, scrollTop: 99999, viewportHeight: 100, overscan: 0 });
    expect([end.start, end.end, end.padBottom]).toEqual([90, 100, 0]);
    expect(computeWindow({ count: 0, rowHeight: 34, scrollTop: 0, viewportHeight: 100 }).end).toBe(0);
    expect(computeWindow({ count: 500, rowHeight: 10, scrollTop: 0, viewportHeight: 0, overscan: 0 }).end).toBe(20);
    expect(fullWindow(3, 34)).toEqual({ start: 0, end: 3, padTop: 0, padBottom: 0, total: 102 });
    expect(pageRows(340, 34)).toBe(9);
    expect(pageRows(10, 34)).toBe(1);
  });
});

describe('formatCell', () => {
  const o = { locale: 'en-US' };
  it('errors, booleans, blanks', () => {
    expect(formatCell({ error: '#REF!' }, 'number')).toBe('#REF!');
    expect(formatCell(true, 'text')).toBe('TRUE');
    expect(formatCell('', 'number')).toBe('');
  });
  it('numbers, currency, percent', () => {
    expect(formatCell(1234.5, 'number', o)).toBe('1,234.5');
    expect(formatCell('1234.5', 'number', o)).toBe('1,234.5');
    expect(formatCell('n/a', 'number', o)).toBe('n/a');
    expect(formatCell(1200, 'currency', o)).toBe('$1,200.00');
    expect(formatCell(5, 'currency', { locale: 'en-US', currency: 'EUR' })).toBe('€5.00');
    expect(formatCell(0.125, 'percent', o)).toBe('12.5%');
    expect(formatCell('12%', 'percent', o)).toBe('12%');
  });
  it('dates', () => {
    expect(formatCell('2026-03-04', 'date', o)).toBe('Mar 4, 2026');
    expect(formatCell('soon', 'date', o)).toBe('soon');
  });
});

describe('filters', () => {
  it('text', () => {
    expect(parseFilter('text', 'pa')('Paper')).toBe(true);
    expect(parseFilter('text', 'pa')('Ink')).toBe(false);
    expect(parseFilter('text', '=ink')('Ink')).toBe(true);
    expect(parseFilter('text', '=ink')('Inks')).toBe(false);
    expect(parseFilter('text', '!ink')('Pen')).toBe(true);
    expect(parseFilter('text', '*')('')).toBe(false);
    expect(parseFilter('text', '!')('')).toBe(true);
    expect(parseFilter('text', 'ref')({ error: '#REF!' })).toBe(true);
    expect(parseFilter('text', '   ')('anything')).toBe(true);
  });
  it('numbers', () => {
    expect(parseFilter('number', '> 10')(11)).toBe(true);
    expect(parseFilter('number', '> 10')(10)).toBe(false);
    expect(parseFilter('number', '>=10')('10')).toBe(true);
    expect(parseFilter('number', '<=1,000')(1000)).toBe(true);
    expect(parseFilter('number', '!=3')(3)).toBe(false);
    expect(parseFilter('number', '5..10')(7)).toBe(true);
    expect(parseFilter('number', '10..5')(11)).toBe(false);
    expect(parseFilter('number', '7')(7)).toBe(true);
    expect(parseFilter('number', '> 1')({ error: '#VALUE!' })).toBe(false);
    expect(parseFilter('number', 'abc')('abcd')).toBe(true);
    expect(parseFilter('currency', '> $100')(150)).toBe(true);
    expect(parseFilter('percent', '>= 20')(0.25)).toBe(true);
    expect(parseFilter('percent', '< 20%')(0.25)).toBe(false);
  });
  it('dates', () => {
    expect(parseFilter('date', '2026-03')('2026-03-14')).toBe(true);
    expect(parseFilter('date', '2026-03')('2026-04-01')).toBe(false);
    expect(parseFilter('date', '> 2026-03-01')('2026-03-02')).toBe(true);
    expect(parseFilter('date', '<= 2026-03-01')('2026-03-02')).toBe(false);
    expect(parseFilter('date', '2026-03-01..2026-03-31')('2026-03-31')).toBe(true);
    expect(parseFilter('date', '2026-03-01..2026-03')('2026-04-01')).toBe(false);
    expect(parseFilter('date', 'mar')('march')).toBe(true);
  });
  it('checkbox', () => {
    expect(parseFilter('checkbox', 'checked')(true)).toBe(true);
    expect(parseFilter('checkbox', 'checked')(false)).toBe(false);
    expect(parseFilter('checkbox', 'unchecked')(false)).toBe(true);
    expect(parseFilter('checkbox', 'whatever')(false)).toBe(true);
  });
  it('filterRows combines columns', () => {
    const cols = [
      { id: 'a', kind: 'text' as const },
      { id: 'n', kind: 'number' as const },
    ];
    const data = [
      ['Pens', 2],
      ['Paper', 10],
      ['Pins', 30],
    ];
    const cell = (r: number, c: number) => data[r]![c]!;
    expect(filterRows(cols, 3, cell, undefined)).toEqual([0, 1, 2]);
    expect(filterRows(cols, 3, cell, { a: 'p' })).toEqual([0, 1, 2]);
    expect(filterRows(cols, 3, cell, { a: 'pe', n: '' })).toEqual([0, 1]);
    expect(filterRows(cols, 3, cell, { a: 'p', n: '> 5' })).toEqual([1, 2]);
    expect(hasFilters({ a: ' ' })).toBe(false);
    expect(hasFilters({ a: 'x' })).toBe(true);
  });
});
