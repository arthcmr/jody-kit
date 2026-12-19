import { describe, expect, it } from 'vitest';
import {
  TBL,
  autoWidth,
  blankTable,
  clearRange,
  computeTable,
  copyRange,
  deleteColumn,
  deleteRowIndexes,
  deleteRows,
  duplicateRow,
  fromMatrix,
  inferKind,
  insertColumn,
  insertRow,
  looksTabular,
  mergeColumns,
  moveColumn,
  normalizeKind,
  normalizeTable,
  parseDelimited,
  pasteAt,
  readCheck,
  readNumber,
  renameColumn,
  setCell,
  setColumnKind,
  setColumnWidth,
  sortRows,
  tableSize,
  toDelimited,
  toMatrix,
  type MakeId,
  type TableData,
} from './model';

const counter = (): MakeId => {
  let n = 0;
  return (p) => `${p}${++n}`;
};

const sample = (): TableData => ({
  title: 'T',
  cols: [
    { id: 'a', name: 'Item', kind: 'text', w: 200 },
    { id: 'b', name: 'Price', kind: 'number', w: 100 },
    { id: 'c', name: 'Done', kind: 'checkbox', w: 96 },
  ],
  rows: [
    { id: 'r1', cells: { a: 'Pens', b: '2.5', c: true } },
    { id: 'r2', cells: { a: 'Paper', b: '10' } },
    { id: 'r3', cells: { a: 'Ink', b: '=B1*2' } },
  ],
});

describe('model: ported jody-app suite (tables.test.js)', () => {
  it('CSV in and out, with quotes and line breaks', () => {
    const m = parseDelimited('name,note\n"Ana","said ""hi""\nthen left"\nBo,ok');
    expect(m).toEqual([
      ['name', 'note'],
      ['Ana', 'said "hi"\nthen left'],
      ['Bo', 'ok'],
    ]);
    expect(parseDelimited(toDelimited(m))).toEqual(m);
  });

  it('rows from a spreadsheet make a typed table', () => {
    expect(looksTabular('a\tb\n1\t2')).toBe(true);
    expect(looksTabular('just text\nmore')).toBe(false);
    const t = fromMatrix(parseDelimited('Item\tPrice\tDone\nPens\t2.5\tyes\nPaper\t10\tno', '\t'));
    expect(t.cols.map((c) => c.kind)).toEqual(['text', 'number', 'checkbox']);
    expect(t.rows.length).toBe(2);
    expect(toMatrix(t)[1]).toEqual(['Pens', '2.5', 'TRUE']);
    t.rows[0]!.cells[t.cols[1]!.id] = '=2*3';
    expect(computeTable(t)(0, 1)).toBe(6);
    expect(tableSize(t).w).toBeGreaterThan(300);
    expect(tableSize(t).h).toBeGreaterThan(150);
  });
});

describe('model: kinds and inference', () => {
  it('normalizes the legacy check kind', () => {
    expect(normalizeKind('check')).toBe('checkbox');
    expect(normalizeKind('weird')).toBe('text');
    const legacy = { cols: [{ id: 'x', name: 'X', kind: 'check' as never }], rows: [] };
    expect(normalizeTable(legacy).cols[0]!.kind).toBe('checkbox');
    const fine = sample();
    expect(normalizeTable(fine)).toBe(fine);
  });

  it('infers every kind', () => {
    expect(inferKind(['yes', 'no', 'X'])).toBe('checkbox');
    expect(inferKind(['12%', '3.5%'])).toBe('percent');
    expect(inferKind(['1,200', '3.5', '-4'])).toBe('number');
    expect(inferKind(['$1,200.00', '3.50'])).toBe('currency');
    expect(inferKind(['2026-01-02', '2026-12-31'])).toBe('date');
    expect(inferKind(['hello', '2'])).toBe('text');
    expect(inferKind(['', ' '])).toBe('text');
  });

  it('reads numbers per kind', () => {
    expect(readNumber('1,234.5')).toBe(1234.5);
    expect(readNumber('$1,200.50', 'currency')).toBe(1200.5);
    expect(readNumber('-$5', 'currency')).toBe(-5);
    expect(readNumber('€ 7', 'currency')).toBe(7);
    expect(readNumber('12%', 'percent')).toBe(0.12);
    expect(readNumber('12', 'percent')).toBe(0.12);
    expect(readNumber('abc')).toBeNull();
    expect(readNumber('')).toBeNull();
    expect(readNumber(3)).toBe(3);
    expect(readNumber(true)).toBeNull();
  });

  it('readCheck', () => {
    for (const v of ['true', 'YES', 'x', '✓', '1', ' 1 ']) expect(readCheck(v)).toBe(true);
    for (const v of ['false', 'no', '', '0', 'maybe']) expect(readCheck(v)).toBe(false);
  });

  it('autoWidth clamps 100..320', () => {
    expect(autoWidth('A', [])).toBe(100);
    expect(autoWidth('A', ['x'.repeat(200)])).toBe(320);
    expect(autoWidth('Name', ['abcdefghijklmn'])).toBe(24 + 14 * 8);
  });

  it('blankTable has Name, Status, Done and three rows', () => {
    const t = blankTable(counter());
    expect(t.cols.map((c) => [c.name, c.kind, c.w])).toEqual([
      ['Name', 'text', 200],
      ['Status', 'text', TBL.colW],
      ['Done', 'checkbox', 96],
    ]);
    expect(t.rows.map((r) => r.id)).toEqual(['row4', 'row5', 'row6']);
  });

  it('fromMatrix without header names columns by letter', () => {
    const t = fromMatrix([['1', 'a']], { header: false, makeId: counter() });
    expect(t.cols.map((c) => c.name)).toEqual(['A', 'B']);
    expect(fromMatrix([['Only']], { makeId: counter() }).rows.length).toBe(1);
  });
});

describe('model: computeTable reads typed values', () => {
  it('currency and percent cells work in formulas; checkboxes are booleans', () => {
    const t: TableData = {
      cols: [
        { id: 'p', name: 'Price', kind: 'currency' },
        { id: 'm', name: 'Margin', kind: 'percent' },
        { id: 'd', name: 'Done', kind: 'checkbox' },
        { id: 'x', name: 'X', kind: 'text' },
      ],
      rows: [{ id: 'r', cells: { p: '$1,000', m: '12%', x: '=A1*B1' } }],
    };
    const g = computeTable(t);
    expect(g(0, 0)).toBe(1000);
    expect(g(0, 1)).toBe(0.12);
    expect(g(0, 2)).toBe(false);
    expect(g(0, 3)).toBe(120);
  });

  it('text in a number column stays text', () => {
    const t = sample();
    const g = computeTable(setCell(t, 0, 1, 'n/a'));
    expect(g(0, 1)).toBe('n/a');
    expect(g(2, 1)).toEqual({ error: '#VALUE!' });
  });
});

describe('model: edits are pure', () => {
  it('setCell, checkbox coercion', () => {
    const t = sample();
    const n = setCell(t, 1, 0, 'Card');
    expect(n.rows[1]!.cells.a).toBe('Card');
    expect(t.rows[1]!.cells.a).toBe('Paper');
    expect(setCell(t, 1, 2, 'yes').rows[1]!.cells.c).toBe(true);
    expect(setCell(t, 9, 0, 'x')).toBe(t);
  });

  it('clearRange removes the cells', () => {
    const n = clearRange(sample(), { r0: 0, r1: 1, c0: 0, c1: 1 });
    expect(n.rows[0]!.cells).toEqual({ c: true });
    expect(n.rows[1]!.cells).toEqual({});
    expect(n.rows[2]!.cells.a).toBe('Ink');
    const v = clearRange(sample(), { r0: 0, r1: 0, c0: 0, c1: 0 }, [2]);
    expect(v.rows[2]!.cells.a).toBeUndefined();
    expect(v.rows[0]!.cells.a).toBe('Pens');
  });

  it('copyRange gives TSV with raw formulas and TRUE/FALSE', () => {
    expect(copyRange(sample(), { r0: 0, r1: 2, c0: 0, c1: 2 })).toBe(
      'Pens\t2.5\tTRUE\nPaper\t10\tFALSE\nInk\t=B1*2\tFALSE',
    );
    expect(copyRange(sample(), { r0: 0, r1: 0, c0: 0, c1: 0 }, [1])).toBe('Paper');
    expect(toDelimited([['a\tb', 'c\nd']], '\t')).toBe('a b\tc d');
  });

  it('pasteAt grows columns and rows', () => {
    const res = pasteAt(sample(), 2, 1, '1\t2\t3\n4\t5\tyes', { makeId: counter() })!;
    expect(res.range).toEqual({ r0: 2, r1: 3, c0: 1, c1: 3 });
    const t = res.table;
    expect(t.cols.map((c) => c.name)).toEqual(['Item', 'Price', 'Done', 'D']);
    expect(t.cols[3]!.kind).toBe('text');
    expect(t.rows.length).toBe(4);
    expect(t.rows[2]!.cells).toEqual({ a: 'Ink', b: '1', c: false, col1: '3' });
    expect(t.rows[3]!.cells).toEqual({ b: '4', c: false, col1: 'yes' });
    expect(t.rows[3]!.id).toBe('row2');
  });

  it('pasteAt reads CSV without tabs, checks in checkbox columns, follows a view mapping', () => {
    const res = pasteAt(sample(), 0, 2, 'x\nno', { rows: [2, 0] })!;
    expect(res.table.rows[2]!.cells.c).toBe(true);
    expect(res.table.rows[0]!.cells.c).toBe(false);
    expect(pasteAt(sample(), 0, 0, '')).toBeNull();
    const csv = pasteAt(sample(), 0, 0, '"a,b",c')!;
    expect(csv.table.rows[0]!.cells.a).toBe('a,b');
    expect(csv.table.rows[0]!.cells.b).toBe('c');
  });

  it('pasteAt past a filtered view appends rows at the end', () => {
    const res = pasteAt(sample(), 0, 0, 'A\nB', { rows: [1], makeId: counter() })!;
    expect(res.table.rows.length).toBe(4);
    expect(res.table.rows[1]!.cells.a).toBe('A');
    expect(res.table.rows[3]!.cells.a).toBe('B');
  });

  it('insertRow, duplicateRow, deleteRows', () => {
    const id = counter();
    expect(insertRow(sample(), 1, id).rows.map((r) => r.id)).toEqual(['r1', 'row1', 'r2', 'r3']);
    expect(insertRow(sample(), undefined, id).rows.at(-1)!.id).toBe('row2');
    const d = duplicateRow(sample(), 0, id);
    expect(d.rows[1]!.cells).toEqual(d.rows[0]!.cells);
    expect(d.rows[1]!.id).toBe('row3');
    expect(deleteRows(sample(), 0, 1).rows.map((r) => r.id)).toEqual(['r3']);
    const all = deleteRows(sample(), 0, 2, id);
    expect(all.rows).toEqual([{ id: 'row4', cells: {} }]);
    expect(deleteRowIndexes(sample(), [0, 2]).rows.map((r) => r.id)).toEqual(['r2']);
  });

  it('insertColumn names by letter, deleteColumn keeps the last', () => {
    const t = insertColumn(sample(), 1, counter());
    expect(t.cols.map((c) => c.name)).toEqual(['Item', 'D', 'Price', 'Done']);
    const d = deleteColumn(sample(), 0);
    expect(d.cols.map((c) => c.id)).toEqual(['b', 'c']);
    expect(d.rows[0]!.cells.a).toBeUndefined();
    const single: TableData = { cols: [{ id: 'a', name: 'A', kind: 'text' }], rows: [] };
    expect(deleteColumn(single, 0)).toBe(single);
  });

  it('renameColumn trims, caps at 60, keeps old on blank', () => {
    expect(renameColumn(sample(), 0, '  New  ').cols[0]!.name).toBe('New');
    expect(renameColumn(sample(), 0, '   ').cols[0]!.name).toBe('Item');
    expect(renameColumn(sample(), 0, 'x'.repeat(80)).cols[0]!.name.length).toBe(60);
  });

  it('setColumnKind converts to and from checkbox', () => {
    const t = setCell(sample(), 0, 0, 'yes');
    const c = setColumnKind(t, 0, 'checkbox');
    expect(c.rows.map((r) => r.cells.a)).toEqual([true, false, false]);
    const back = setColumnKind(sample(), 2, 'text');
    expect(back.rows.map((r) => r.cells.c)).toEqual(['TRUE', '', '']);
    expect(setColumnKind(sample(), 1, 'currency').rows).toEqual(sample().rows);
  });

  it('setColumnWidth clamps', () => {
    expect(setColumnWidth(sample(), 0, 10).cols[0]!.w).toBe(64);
    expect(setColumnWidth(sample(), 0, 5000).cols[0]!.w).toBe(900);
  });

  it('moveColumn', () => {
    expect(moveColumn(sample(), 0, 2).cols.map((c) => c.id)).toEqual(['b', 'c', 'a']);
    expect(moveColumn(sample(), 2, 0).cols.map((c) => c.id)).toEqual(['c', 'a', 'b']);
    const t = sample();
    expect(moveColumn(t, 1, 1)).toBe(t);
  });

  it('mergeColumns keeps ids and widths of matching names (linked.js)', () => {
    const old = sample();
    const next = fromMatrix(
      [
        ['price', 'New'],
        ['1', 'hello'],
      ],
      { makeId: counter() },
    );
    const m = mergeColumns(old, next);
    expect(m.cols[0]!.id).toBe('b');
    expect(m.cols[0]!.w).toBe(100);
    expect(m.cols[1]!.id).toBe('col2');
    expect(m.rows[0]!.cells).toEqual({ b: '1', col2: 'hello' });
  });
});

describe('model: sortRows', () => {
  it('numeric sort by shown value, blanks last both ways, stable', () => {
    const t: TableData = {
      cols: [{ id: 'n', name: 'N', kind: 'number' }],
      rows: [
        { id: '1', cells: { n: '10' } },
        { id: '2', cells: {} },
        { id: '3', cells: { n: '=2' } },
        { id: '4', cells: { n: '10' } },
        { id: '5', cells: { n: '=1/0' } },
      ],
    };
    expect(sortRows(t, 0, 1).rows.map((r) => r.id)).toEqual(['3', '1', '4', '2', '5']);
    expect(sortRows(t, 0, -1).rows.map((r) => r.id)).toEqual(['1', '4', '3', '2', '5']);
  });

  it('text sort uses numeric collation', () => {
    const t: TableData = {
      cols: [{ id: 'a', name: 'A', kind: 'text' }],
      rows: ['item 10', 'item 2', 'Apple'].map((v, i) => ({ id: String(i), cells: { a: v } })),
    };
    expect(sortRows(t, 0, 1).rows.map((r) => r.cells.a)).toEqual(['Apple', 'item 2', 'item 10']);
  });

  it('checkbox and currency sort numerically', () => {
    const s = sortRows(sample(), 2, -1);
    expect(s.rows[0]!.id).toBe('r1');
    const t: TableData = {
      cols: [{ id: 'p', name: 'P', kind: 'currency' }],
      rows: ['$20', '$3', '$100'].map((v, i) => ({ id: String(i), cells: { p: v } })),
    };
    expect(sortRows(t, 0, 1).rows.map((r) => r.cells.p)).toEqual(['$3', '$20', '$100']);
  });
});
