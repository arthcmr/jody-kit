import { describe, expect, it } from 'vitest';
import {
  FORMULA_FUNCTIONS,
  colIndex,
  colName,
  computeGrid,
  evaluate,
  tokenize,
  FormulaError,
  cellName,
} from './formula';

const one = (src: string) => computeGrid([[`=${src}`]])(0, 0);

describe('formula: ported jody-app suite (formula.test.js)', () => {
  it('column names', () => {
    expect(colName(0)).toBe('A');
    expect(colName(25)).toBe('Z');
    expect(colName(26)).toBe('AA');
    expect(colIndex('AA')).toBe(26);
    expect(colIndex('zz')).toBe(701);
    expect(colName(701)).toBe('ZZ');
    expect(cellName(2, 1)).toBe('B3');
  });

  it('refs, ranges, functions, text', () => {
    const g = computeGrid([
      ['Item', 'Price', 'Qty', 'Total'],
      ['Pens', '2.5', '4', '=B2*C2'],
      ['Paper', '10', '1', '=B3*C3'],
      ['', '', '=SUM(C2:C3)', '=SUM(D2:D3)'],
      ['=A2&" and "&A3', '=AVERAGE(B2:B3)', '=IF(D4>15,"big","small")', '=ROUND(10/3, 2)'],
    ]);
    expect(g(1, 3)).toBe(10);
    expect(g(3, 2)).toBe(5);
    expect(g(3, 3)).toBe(20);
    expect(g(4, 0)).toBe('Pens and Paper');
    expect(g(4, 1)).toBe(6.25);
    expect(g(4, 2)).toBe('big');
    expect(g(4, 3)).toBe(3.33);
  });

  it('errors', () => {
    const g = computeGrid([
      ['=A2', '=1/0', '=NOPE(1)', '=Z9'],
      ['=A1', '', '', ''],
    ]);
    expect(g(0, 0)).toEqual({ error: '#CYCLE!' });
    expect(g(1, 0)).toEqual({ error: '#CYCLE!' });
    expect(g(0, 1)).toEqual({ error: '#DIV/0!' });
    expect(g(0, 2)).toEqual({ error: '#NAME?' });
    expect(g(0, 3)).toEqual({ error: '#REF!' });
  });
});

describe('formula: syntax', () => {
  it('numbers, percents, exponents', () => {
    expect(one('1e3')).toBe(1000);
    expect(one('.5+1')).toBe(1.5);
    expect(one('50%*10')).toBe(5);
    expect(one('2^3^2')).toBe(512); // right associative
  });

  it('keeps the -2^2 = 4 quirk (unary minus binds tighter than ^, unlike Excel)', () => {
    expect(one('-2^2')).toBe(4);
    expect(one('0-2^2')).toBe(-4);
  });

  it('strings with doubled quotes, concat with &', () => {
    expect(one('"say ""hi"""')).toBe('say "hi"');
    expect(one('"a"&1&TRUE')).toBe('a1true');
    expect(one('"unterminated')).toEqual({ error: '#VALUE!' });
  });

  it('comparisons: case-insensitive text, numeric otherwise', () => {
    expect(one('"abc"="ABC"')).toBe(true);
    expect(one('2<10')).toBe(true);
    expect(one('"2"<"10"')).toBe(false);
    expect(one('3<>3')).toBe(false);
    expect(one('3>=3')).toBe(true);
    expect(one('3<=2')).toBe(false);
  });

  it('semicolons work as commas, $ in refs is ignored', () => {
    const g = computeGrid([['1', '2', '=SUM($A$1;B1)']]);
    expect(g(0, 2)).toBe(3);
  });

  it('bad syntax and unknown characters', () => {
    expect(one('1+')).toEqual({ error: '#VALUE!' });
    expect(one('(1')).toEqual({ error: '#VALUE!' });
    expect(one('1 2')).toEqual({ error: '#VALUE!' });
    expect(one('1#2')).toEqual({ error: '#NAME?' });
    expect(one('"a"*2')).toEqual({ error: '#VALUE!' });
    expect(one('FOO')).toEqual({ error: '#NAME?' });
  });

  it('a range in scalar position is its first cell', () => {
    const g = computeGrid([['7', '8', '=A1:B1']]);
    expect(g(0, 2)).toBe('7'); // as stored, like jody-app
  });

  it('results round to 10 decimals; non-finite is #DIV/0!', () => {
    expect(one('0.1+0.2')).toBe(0.3);
    expect(one('10^400')).toEqual({ error: '#DIV/0!' });
  });

  it('numbers with thousands commas in cells', () => {
    const g = computeGrid([['1,200', '=A1*2']]);
    expect(g(0, 1)).toBe(2400);
  });

  it('errors propagate through references', () => {
    const g = computeGrid([['=1/0', '=A1+1', '=SUM(A1:B1)']]);
    expect(g(0, 1)).toEqual({ error: '#DIV/0!' });
    expect(g(0, 2)).toEqual({ error: '#DIV/0!' });
  });

  it('self reference is a cycle', () => {
    expect(computeGrid([['=A1+1']])(0, 0)).toEqual({ error: '#CYCLE!' });
  });

  it('non-formula cells come back as stored; "=" alone is text', () => {
    const g = computeGrid([['hi', '=', true, null]]);
    expect(g(0, 0)).toBe('hi');
    expect(g(0, 1)).toBe('=');
    expect(g(0, 2)).toBe(true);
    expect(g(0, 3)).toBe('');
    expect(g(5, 5)).toEqual({ error: '#REF!' });
  });

  it('tokenize throws FormulaError', () => {
    expect(() => tokenize('1 @ 2')).toThrow(FormulaError);
    expect(tokenize('A1:B2').map((t) => t.t)).toEqual(['range']);
    expect(() => evaluate('A1', () => 3)).not.toThrow();
  });
});

describe('formula: functions', () => {
  const g = computeGrid([
    ['1', '2', '', 'x', 'TRUE'],
    ['3', 'abc', '4', '', ''],
  ]);
  const at = (src: string) => computeGrid([['1', '2', '', 'x', 'TRUE'], ['3', 'abc', '4', '', ''], [`=${src}`]])(2, 0);

  it('lists 17 functions plus the AVG and CONCATENATE aliases', () => {
    expect([...FORMULA_FUNCTIONS].sort()).toEqual(
      [
        'ABS',
        'AND',
        'AVERAGE',
        'AVG',
        'CONCAT',
        'CONCATENATE',
        'COUNT',
        'COUNTA',
        'IF',
        'LEN',
        'LOWER',
        'MAX',
        'MIN',
        'NOT',
        'OR',
        'ROUND',
        'SUM',
        'TODAY',
        'UPPER',
      ].sort(),
    );
    expect(g(0, 0)).toBe('1');
  });

  it('SUM, AVERAGE, AVG, MIN, MAX, COUNT, COUNTA skip text and blanks', () => {
    expect(at('SUM(A1:C2)')).toBe(10);
    expect(at('AVERAGE(A1:C2)')).toBe(2.5);
    expect(at('AVG(A1:C2)')).toBe(2.5);
    expect(at('MIN(A1:C2)')).toBe(1);
    expect(at('MAX(A1:C2)')).toBe(4);
    expect(at('COUNT(A1:E2)')).toBe(4);
    expect(at('COUNTA(A1:E2)')).toBe(7);
    expect(at('MIN(D1:D2)')).toBe(0);
    expect(at('MAX(D1:D2)')).toBe(0);
    expect(at('AVERAGE(D1:D2)')).toEqual({ error: '#DIV/0!' });
  });

  it('ROUND, ABS', () => {
    expect(at('ROUND(2.567,1)')).toBe(2.6);
    expect(at('ROUND(2.5)')).toBe(3);
    expect(at('ROUND(1234,-2)')).toBe(1200);
    expect(at('ABS(-4)')).toBe(4);
  });

  it('IF, AND, OR, NOT (IF evaluates both branches)', () => {
    expect(at('IF(A1>0,"yes","no")')).toBe('yes');
    expect(at('IF(0,"yes")')).toBe(false);
    expect(at('IF(1)')).toBe(true);
    expect(at('IF(1, 1, 1/0)')).toEqual({ error: '#DIV/0!' });
    expect(at('AND(1,TRUE,"TRUE")')).toBe(true);
    expect(at('AND(1,0)')).toBe(false);
    expect(at('OR(0,E1)')).toBe(true);
    expect(at('NOT(0)')).toBe(true);
  });

  it('CONCAT, CONCATENATE, LEN, UPPER, LOWER', () => {
    expect(at('CONCAT(A1,"-",D1)')).toBe('1-x');
    expect(at('CONCATENATE(A1:B1)')).toBe('12');
    expect(at('LEN("hello")')).toBe(5);
    expect(at('UPPER(B2)')).toBe('ABC');
    expect(at('LOWER("AbC")')).toBe('abc');
  });

  it('TODAY is an ISO date', () => {
    expect(at('TODAY()')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('function names are case-insensitive', () => {
    expect(at('sum(1,2)')).toBe(3);
  });

  it('does not reach Object.prototype through names', () => {
    expect(at('CONSTRUCTOR(1)')).toEqual({ error: '#NAME?' });
  });
});
