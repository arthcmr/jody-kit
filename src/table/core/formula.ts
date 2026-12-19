// Formula engine, ported from jody-app tables/formula.js. Pure: no DOM, no React, no module state.
//
// A cell whose raw value starts with "=" is a formula: numbers (12, 1.5, 1e3, .5, 50% = 0.5), "text" with doubled
// quotes, references (A1, $A$1; dollar signs are accepted and ignored), ranges (A1:B3), + - * / ^, & (joins text),
// comparisons (= <> < > <= >=), brackets, ";" as a comma, and these functions: SUM, AVERAGE (AVG), MIN, MAX, COUNT,
// COUNTA, ROUND, ABS, IF, AND, OR, NOT, CONCAT (CONCATENATE), LEN, UPPER, LOWER, TODAY. TRUE and FALSE are constants.
//
// References are 1-based over DATA rows only: the header row is not addressable, so A1 is the first data row.
// Columns are lettered by position (A, B, ... Z, AA ...), up to three letters.
//
// Errors: #REF! (outside the table), #DIV/0! (division by zero or a non-finite result), #NAME? (unknown function or
// character), #VALUE! (bad syntax or a value that is not a number), #CYCLE! (a cell that depends on itself). An error in
// a referenced cell propagates.
//
// Quirk kept on purpose (matches jody-app, unlike Excel): unary minus binds tighter than ^, so =-2^2 is 4, not -4.
// Also kept: IF evaluates both branches eagerly, so an error in the branch not taken still surfaces; a range in a scalar
// position yields its first cell.

/** One of the error codes a formula can produce. */
export type FormulaErrorCode = '#REF!' | '#DIV/0!' | '#NAME?' | '#VALUE!' | '#CYCLE!';

/** A plain cell value: what is typed, or what a formula yields. */
export type Scalar = string | number | boolean;

/** A computed cell: a scalar, or an error object. */
export type Computed = Scalar | { error: FormulaErrorCode };

type Value = Scalar | null | undefined | Value[];

/** Thrown inside the engine; turned into `{ error }` by `computeGrid`. */
export class FormulaError extends Error {
  readonly code: FormulaErrorCode;
  constructor(code: FormulaErrorCode) {
    super(code);
    this.code = code;
  }
}

const fail = (code: FormulaErrorCode): never => {
  throw new FormulaError(code);
};

/** True for a computed value that is an error. */
export const isFormulaError = (v: unknown): v is { error: FormulaErrorCode } =>
  !!v && typeof v === 'object' && 'error' in (v as object);

/** "A" -> 0, "Z" -> 25, "AA" -> 26. */
export const colIndex = (letters: string): number =>
  [...letters.toUpperCase()].reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0) - 1;

/** 0 -> "A", 26 -> "AA". */
export function colName(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** "B3" -> { c: 1, r: 2 } (zero-based, data rows). */
export const cellName = (r: number, c: number): string => `${colName(c)}${r + 1}`;

interface Pos {
  c: number;
  r: number;
}
type Token =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'ref'; a: Pos }
  | { t: 'range'; a: Pos; b: Pos }
  | { t: 'name'; v: string }
  | { t: 'op'; v: string };

/** Splits formula source (without the leading =) into tokens. Throws FormulaError. */
export function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      let v = '';
      while (j < src.length && !(src[j] === '"' && src[j + 1] !== '"')) {
        if (src[j] === '"') j++;
        v += src[j++];
      }
      if (j >= src.length) fail('#VALUE!');
      out.push({ t: 'str', v });
      i = j + 1;
      continue;
    }
    const rest = src.slice(i);
    const num = rest.match(/^\d+(\.\d+)?(e[+-]?\d+)?%?/i) || rest.match(/^\.\d+%?/);
    if (num) {
      const raw = num[0];
      out.push({ t: 'num', v: raw.endsWith('%') ? parseFloat(raw) / 100 : parseFloat(raw) });
      i += raw.length;
      continue;
    }
    const ref = rest.match(/^\$?([A-Za-z]{1,3})\$?(\d+)(?::\$?([A-Za-z]{1,3})\$?(\d+))?(?![A-Za-z0-9(])/);
    if (ref) {
      const a = { c: colIndex(ref[1]!), r: +ref[2]! - 1 };
      out.push(ref[3] ? { t: 'range', a, b: { c: colIndex(ref[3]), r: +ref[4]! - 1 } } : { t: 'ref', a });
      i += ref[0].length;
      continue;
    }
    const name = rest.match(/^[A-Za-z_][A-Za-z0-9_.]*/);
    if (name) {
      out.push({ t: 'name', v: name[0].toUpperCase() });
      i += name[0].length;
      continue;
    }
    const op = rest.match(/^(<=|>=|<>|[-+*/^&=<>(),:;])/);
    if (op) {
      out.push({ t: 'op', v: op[0] === ';' ? ',' : op[0] });
      i += op[0].length;
      continue;
    }
    fail('#NAME?');
  }
  return out;
}

const isBlank = (v: Value): boolean => v === '' || v === null || v === undefined;
const toNum = (v: Value): number => {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (isBlank(v)) return 0;
  const n = Number(String(v).replace(/,/g, ''));
  if (Number.isNaN(n)) fail('#VALUE!');
  return n;
};
const flat = (a: Value[]): Value[] => (a as unknown[]).flat(Infinity as 1) as Value[];
const nums = (args: Value[]): number[] =>
  flat(args)
    .filter(
      (v) =>
        typeof v === 'number' ||
        typeof v === 'boolean' ||
        (!isBlank(v) && !Number.isNaN(Number(String(v).replace(/,/g, '')))),
    )
    .map(toNum);
const truthy = (v: Value): boolean =>
  typeof v === 'string' ? v.toUpperCase() === 'TRUE' || (v !== '' && !Number.isNaN(Number(v)) && Number(v) !== 0) : !!v;

type Fn = (args: Value[]) => Value;
const sum = (a: Value[]) => nums(a).reduce((x, y) => x + y, 0);
const average: Fn = (a) => {
  const n = nums(a);
  if (!n.length) fail('#DIV/0!');
  return n.reduce((x, y) => x + y, 0) / n.length;
};
const concat: Fn = (a) =>
  flat(a)
    .map((v) => (isBlank(v) ? '' : String(v)))
    .join('');

const FN: Readonly<Record<string, Fn>> = Object.freeze({
  SUM: sum,
  AVERAGE: average,
  AVG: average,
  MIN: (a) => (nums(a).length ? Math.min(...nums(a)) : 0),
  MAX: (a) => (nums(a).length ? Math.max(...nums(a)) : 0),
  COUNT: (a) => nums(a).length,
  COUNTA: (a) => flat(a).filter((v) => !isBlank(v)).length,
  ROUND: ([x, d = 0]) => {
    const k = 10 ** toNum(d);
    return Math.round(toNum(x) * k) / k;
  },
  ABS: ([x]) => Math.abs(toNum(x)),
  IF: ([c, a = true, b = false]) => (truthy(c) ? a : b),
  AND: (a) => flat(a).every(truthy),
  OR: (a) => flat(a).some(truthy),
  NOT: ([x]) => !truthy(x),
  CONCAT: concat,
  CONCATENATE: concat,
  LEN: ([x]) => String(x ?? '').length,
  UPPER: ([x]) => String(x ?? '').toUpperCase(),
  LOWER: ([x]) => String(x ?? '').toLowerCase(),
  TODAY: () => new Date().toISOString().slice(0, 10),
});

/** Names of every supported function, aliases included. */
export const FORMULA_FUNCTIONS: readonly string[] = Object.freeze(Object.keys(FN));

/** Reads a referenced cell (column, row; zero-based). Throws FormulaError for a cell outside the table. */
export type CellReader = (c: number, r: number) => Scalar;

/**
 * Evaluates `src` (without the leading =). `cell(c, r)` gives a cell's value (already computed), throwing for a cell
 * outside the table. Throws FormulaError.
 */
export function evaluate(src: string, cell: CellReader): Scalar {
  const tk = tokenize(src);
  let p = 0;
  const peek = (): Token | undefined => tk[p];
  const peekOp = (...ops: string[]): boolean => {
    const t = tk[p];
    return !!t && t.t === 'op' && ops.includes(t.v);
  };
  const take = (v?: string): Token => {
    const t = tk[p];
    if (!t || (v && (t as { v?: unknown }).v !== v)) fail('#VALUE!');
    p++;
    return t!;
  };
  const range = ({ a, b }: { a: Pos; b: Pos }): Value[] => {
    const out: Value[] = [];
    for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++)
      for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) out.push(cell(c, r));
    return out;
  };
  // comparison < concat < add < mul < pow < unary < atom
  const cmp = (): Value => {
    let l = cat();
    while (peekOp('=', '<>', '<', '>', '<=', '>=')) {
      const o = (take() as { v: string }).v;
      const r = cat();
      const [x, y] =
        typeof l === 'string' || typeof r === 'string'
          ? [String(l).toLowerCase(), String(r).toLowerCase()]
          : [toNum(l), toNum(r)];
      l =
        o === '='
          ? x === y
          : o === '<>'
            ? x !== y
            : o === '<'
              ? x < y
              : o === '>'
                ? x > y
                : o === '<='
                  ? x <= y
                  : x >= y;
    }
    return l;
  };
  const cat = (): Value => {
    let l = add();
    while (peekOp('&')) {
      take();
      const r = add();
      l = `${isBlank(l) ? '' : String(l)}${isBlank(r) ? '' : String(r)}`;
    }
    return l;
  };
  const add = (): Value => {
    let l = mul();
    while (peekOp('+', '-')) {
      const o = (take() as { v: string }).v;
      const r = mul();
      l = o === '+' ? toNum(l) + toNum(r) : toNum(l) - toNum(r);
    }
    return l;
  };
  const mul = (): Value => {
    let l = pow();
    while (peekOp('*', '/')) {
      const o = (take() as { v: string }).v;
      const r = pow();
      if (o === '/' && toNum(r) === 0) fail('#DIV/0!');
      l = o === '*' ? toNum(l) * toNum(r) : toNum(l) / toNum(r);
    }
    return l;
  };
  // Right associative. Its operand is `unary`, which is what makes -2^2 = (-2)^2 = 4 (the kept quirk).
  const pow = (): Value => {
    const l = unary();
    if (peekOp('^')) {
      take();
      return toNum(l) ** toNum(pow());
    }
    return l;
  };
  const unary = (): Value => {
    if (peekOp('-', '+')) {
      const o = (take() as { v: string }).v;
      const v = unary();
      return o === '-' ? -toNum(v) : toNum(v);
    }
    return atom();
  };
  const atom = (): Value => {
    const t = take();
    if (t.t === 'num' || t.t === 'str') return t.v;
    if (t.t === 'ref') return cell(t.a.c, t.a.r);
    if (t.t === 'range') return range(t);
    if (t.t === 'op' && t.v === '(') {
      const v = cmp();
      take(')');
      return v;
    }
    if (t.t === 'name') {
      if (t.v === 'TRUE' || t.v === 'FALSE') return t.v === 'TRUE';
      const f = Object.prototype.hasOwnProperty.call(FN, t.v) ? FN[t.v] : undefined;
      if (!f) return fail('#NAME?');
      take('(');
      const args: Value[] = [];
      if ((peek() as { v?: unknown } | undefined)?.v !== ')') {
        args.push(cmp());
        while ((peek() as { v?: unknown } | undefined)?.v === ',') {
          take();
          args.push(cmp());
        }
      }
      take(')');
      return f(args);
    }
    return fail('#VALUE!');
  };
  const v = cmp();
  if (p < tk.length) fail('#VALUE!');
  if (Array.isArray(v)) return (v[0] ?? '') as Scalar;
  return v as Scalar;
}

/** A raw cell as stored: typed text (a formula when it starts with =), a number, or a checkbox boolean. */
export type RawCell = string | number | boolean | null | undefined;

/** Reads a computed cell by (row, column), zero-based over data rows. */
export type ComputedGrid = (r: number, c: number) => Computed;

/**
 * Every cell's shown value for a grid of raw values (`raw[r][c]`): formulas worked out (lazily, memoised, with cycle
 * detection), the rest as stored. Returns a function (r, c) -> value or { error }.
 */
export function computeGrid(raw: readonly (readonly RawCell[])[]): ComputedGrid {
  const memo = new Map<string, Computed>();
  const busy = new Set<string>();
  const get = (r: number, c: number): Computed => {
    const key = `${r},${c}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    if (r < 0 || c < 0 || r >= raw.length || c >= (raw[r]?.length ?? 0)) fail('#REF!');
    if (busy.has(key)) fail('#CYCLE!');
    const v = raw[r]![c];
    let out: Computed;
    if (typeof v === 'string' && v.startsWith('=') && v.length > 1) {
      busy.add(key);
      try {
        let res: Computed = evaluate(v.slice(1), (cc, rr) => {
          const x = get(rr, cc);
          if (isFormulaError(x)) fail(x.error);
          return x as Scalar;
        });
        if (typeof res === 'number' && !Number.isFinite(res)) res = { error: '#DIV/0!' };
        else if (typeof res === 'number') res = Math.round(res * 1e10) / 1e10;
        out = res;
      } catch (e) {
        out = { error: e instanceof FormulaError ? e.code : '#VALUE!' };
      } finally {
        busy.delete(key);
      }
    } else out = v ?? '';
    memo.set(key, out);
    return out;
  };
  return (r, c) => {
    try {
      return get(r, c);
    } catch (e) {
      return { error: e instanceof FormulaError ? e.code : '#VALUE!' };
    }
  };
}

/** True when a raw value is a formula (starts with = and has a body). */
export const isFormula = (v: unknown): v is string => typeof v === 'string' && v.startsWith('=') && v.length > 1;
