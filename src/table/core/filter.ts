// Filter predicates per column type, for the grid's filter row. NEW (jody-app has no filter UI). Pure.
//
// A filter is the text typed in a column's filter cell:
//   text:                       case-insensitive "contains"; "=word" exact; "!word" does not contain; "*" any filled;
//                               "!" or "!*" only blanks.
//   number, currency, percent:  "> 10", ">= 10", "< 10", "<= 10", "= 10", "!= 10", "10..20" (inclusive), or a plain
//                               number (equals). Percent filters read "12" and "12%" as 12%. Anything else: contains.
//   date:                       "2026-03-04" (on), "> 2026-03-01", "< ...", ">= ...", "<= ...", "2026-03-01..2026-03-31",
//                               or a prefix "2026-03" (that month). Anything else: contains.
//   checkbox:                   "checked" (also true, yes, x, 1) or "unchecked" (false, no, 0).
// Blank filters match everything. Errors match only text filters that contain their code.

import { isFormulaError, type Computed } from './formula';
import { readNumber, type ColumnKind } from './model';

/** Tests one computed cell. */
export type CellPredicate = (v: Computed) => boolean;

const always: CellPredicate = () => true;
const blank = (v: Computed) => v === '' || v === null || v === undefined;
const text = (v: Computed) => (isFormulaError(v) ? v.error : String(v ?? '')).toLowerCase();

function textPredicate(q: string): CellPredicate {
  if (q === '*') return (v) => !blank(v);
  if (q === '!' || q === '!*') return (v) => blank(v);
  if (q.startsWith('=')) {
    const s = q.slice(1).trim().toLowerCase();
    return (v) => text(v) === s;
  }
  if (q.startsWith('!')) {
    const s = q.slice(1).trim().toLowerCase();
    return (v) => !text(v).includes(s);
  }
  const s = q.toLowerCase();
  return (v) => text(v).includes(s);
}

type Cmp = (a: number, b: number) => boolean;
const OPS: Record<string, Cmp> = {
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
  '=': (a, b) => a === b,
  '!=': (a, b) => a !== b,
  '<>': (a, b) => a !== b,
};

function numberPredicate(q: string, kind: ColumnKind): CellPredicate | null {
  const read = (s: string) => readNumber(s.trim(), kind);
  const val = (v: Computed): number | null =>
    isFormulaError(v) || typeof v === 'boolean' ? null : typeof v === 'number' ? v : readNumber(v, kind);
  const between = q.match(/^(.+?)\.\.(.+)$/);
  if (between) {
    const a = read(between[1]!);
    const b = read(between[2]!);
    if (a === null || b === null) return null;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    return (v) => {
      const n = val(v);
      return n !== null && n >= lo - 1e-9 && n <= hi + 1e-9;
    };
  }
  const m = q.match(/^(>=|<=|!=|<>|>|<|=)?\s*(.+)$/);
  if (!m) return null;
  const b = read(m[2]!);
  if (b === null) return null;
  const op = OPS[m[1] || '=']!;
  const eq = !m[1] || m[1] === '=';
  return (v) => {
    const n = val(v);
    if (n === null) return false;
    return eq ? Math.abs(n - b) < 1e-9 : op(n, b);
  };
}

const ISO_PART = /^\d{4}(-\d{2}(-\d{2})?)?$/;
function datePredicate(q: string): CellPredicate | null {
  const val = (v: Computed) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
  const between = q.match(/^(\S+)\s*\.\.\s*(\S+)$/);
  if (between && ISO_PART.test(between[1]!) && ISO_PART.test(between[2]!)) {
    const lo = between[1]!;
    const hi = between[2]!;
    return (v) => {
      const d = val(v);
      return d !== null && d >= lo && d.slice(0, hi.length) <= hi;
    };
  }
  const m = q.match(/^(>=|<=|>|<|=)?\s*(\S+)$/);
  if (!m || !ISO_PART.test(m[2]!)) return null;
  const b = m[2]!;
  const op = m[1] || '=';
  return (v) => {
    const d = val(v);
    if (d === null) return false;
    const head = d.slice(0, b.length);
    if (op === '=') return head === b;
    if (op === '>') return head > b;
    if (op === '>=') return head >= b;
    if (op === '<') return head < b;
    return head <= b;
  };
}

/** Builds a predicate from filter text for a column type. Blank text matches everything. */
export function parseFilter(kind: ColumnKind, query: string): CellPredicate {
  const q = String(query ?? '').trim();
  if (!q) return always;
  if (kind === 'checkbox') {
    if (/^(checked|true|yes|x|✓|1)$/i.test(q)) return (v) => v === true;
    if (/^(unchecked|false|no|0)$/i.test(q)) return (v) => v !== true;
    return always;
  }
  if (kind === 'number' || kind === 'currency' || kind === 'percent')
    return numberPredicate(q, kind) ?? textPredicate(q);
  if (kind === 'date') return datePredicate(q) ?? textPredicate(q);
  return textPredicate(q);
}

/** Column filters by column id. */
export type ColumnFilters = Readonly<Record<string, string>>;

/** True when any filter is non-blank. */
export const hasFilters = (filters: ColumnFilters | undefined): boolean =>
  !!filters && Object.values(filters).some((q) => String(q ?? '').trim() !== '');

/**
 * Data row indexes that pass every column filter, in table order. `cell(r, c)` reads computed values.
 * Returns every index when no filter is set.
 */
export function filterRows(
  cols: readonly { id: string; kind: ColumnKind }[],
  rowCount: number,
  cell: (r: number, c: number) => Computed,
  filters: ColumnFilters | undefined,
): number[] {
  const active = cols
    .map((c, i) => ({ i, p: filters && filters[c.id] ? parseFilter(c.kind, filters[c.id]!) : null }))
    .filter((x): x is { i: number; p: CellPredicate } => !!x.p && x.p !== always);
  const out: number[] = [];
  for (let r = 0; r < rowCount; r++) if (active.every(({ i, p }) => p(cell(r, i)))) out.push(r);
  return out;
}
