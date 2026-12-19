// Table model, ported from the pure parts of jody-app tables/tables.js and tables/linked.js, plus the edit operations
// Grid.jsx did inline (set, clear, paste that grows the table, insert, delete, sort, type change). Pure: every function
// returns a new table and never mutates its input. Ids come from an injected `makeId` (default: random).

import { colName, computeGrid, isFormula, type ComputedGrid, type RawCell } from './formula';

/** Column types. `checkbox` stores booleans; every other type stores what was typed (strings). */
export type ColumnKind = 'text' | 'number' | 'currency' | 'percent' | 'date' | 'checkbox';

/** A column. `w` is its width in pixels. */
export interface TableColumn {
  id: string;
  name: string;
  kind: ColumnKind;
  w?: number;
}

/** A stored cell: typed text (a formula when it starts with =) or a checkbox boolean. */
export type CellValue = string | boolean;

/** A row: cells by column id. Missing cells are blank. */
export interface TableRow {
  id: string;
  cells: Record<string, CellValue>;
}

/** A table: columns and rows. `title` is optional and untouched by the grid. */
export interface TableData {
  title?: string;
  cols: TableColumn[];
  rows: TableRow[];
}

/** Makes a fresh id with a prefix ("col", "row"). */
export type MakeId = (prefix: 'col' | 'row') => string;

/** Default id maker: random, no shared state. */
export const randomId: MakeId = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`;

/** Every column type with its English label, in menu order. */
export const COLUMN_KINDS: Readonly<Record<ColumnKind, string>> = Object.freeze({
  text: 'Text',
  number: 'Number',
  currency: 'Currency',
  percent: 'Percent',
  checkbox: 'Checkbox',
  date: 'Date',
});

/** Kinds shown right aligned with tabular numbers. */
export const NUMERIC_KINDS: ReadonlySet<ColumnKind> = new Set<ColumnKind>(['number', 'currency', 'percent']);

/** Grid metrics from jody-app (tables.js TBL): heights and widths in pixels. */
export const TBL = Object.freeze({
  head: 52,
  row: 34,
  colHead: 36,
  num: 40,
  add: 36,
  foot: 40,
  pad: 8,
  colW: 160,
  minColW: 64,
  maxColW: 900,
});

/** Accepts jody-app's legacy `check` kind (and anything unknown) and returns a kit kind. */
export function normalizeKind(kind: string | undefined): ColumnKind {
  if (kind === 'check') return 'checkbox';
  return kind && kind in COLUMN_KINDS ? (kind as ColumnKind) : 'text';
}

/** A jody-app table (`kind: 'check'`) as a kit table. Returns the same object when nothing changes. */
export function normalizeTable<T extends TableData>(t: T): T {
  if (t.cols.every((c) => c.kind === normalizeKind(c.kind))) return t;
  return { ...t, cols: t.cols.map((c) => ({ ...c, kind: normalizeKind(c.kind) })) };
}

const TRUEISH = /^(true|yes|x|✓|1)$/i;
/** How pasted or converted text reads as a checkbox. */
export const readCheck = (v: unknown): boolean => (typeof v === 'boolean' ? v : TRUEISH.test(String(v ?? '').trim()));

/** A new empty table: Name, Status, Done; three rows. */
export function blankTable(makeId: MakeId = randomId): TableData {
  const cols: TableColumn[] = [
    { id: makeId('col'), name: 'Name', kind: 'text', w: 200 },
    { id: makeId('col'), name: 'Status', kind: 'text', w: TBL.colW },
    { id: makeId('col'), name: 'Done', kind: 'checkbox', w: 96 },
  ];
  return { title: 'Table', cols, rows: [0, 1, 2].map(() => ({ id: makeId('row'), cells: {} })) };
}

/** The board card's size for a table (tables.js tableSize). */
export function tableSize(t: Pick<TableData, 'cols' | 'rows'>): { w: number; h: number } {
  const w = TBL.pad * 2 + 4 + TBL.num + t.cols.reduce((n, c) => n + (c.w || TBL.colW), 0) + TBL.add;
  const h = TBL.head + TBL.colHead + t.rows.length * TBL.row + TBL.foot + TBL.pad + 4;
  return { w: Math.round(w), h: Math.round(h) };
}

// ---------- reading numbers ----------

const CURRENCY = /^(-)?\s*(?:US\$|R\$|C\$|A\$|[$€£¥₹])\s*(-)?\s*([\d,]*\.?\d+)\s*$/;
/**
 * Reads typed text as a number for a column type. Number: "1,234.5". Currency: also "$1,234.50", "-$5". Percent:
 * "12%" -> 0.12 and a bare "12" -> 0.12 (as a spreadsheet does in a percent cell). Returns null when it is not a number.
 */
export function readNumber(v: unknown, kind: ColumnKind = 'number'): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s) return null;
  if (kind === 'percent') {
    const m = s.match(/^(-?[\d,]*\.?\d+)\s*%?$/);
    return m ? Number(m[1]!.replace(/,/g, '')) / 100 : null;
  }
  if (kind === 'currency') {
    const m = s.match(CURRENCY);
    if (m) return Number(m[3]!.replace(/,/g, '')) * (m[1] || m[2] ? -1 : 1);
  }
  if (!/^-?[\d,]*\.?\d+(e[+-]?\d+)?$/i.test(s)) return null;
  const n = Number(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

// ---------- type inference ----------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/**
 * Guesses a column type from its values (blanks ignored): checkbox words, then percents, currency amounts, plain
 * numbers, ISO dates; otherwise text. Extends tables.js fromMatrix with currency and percent.
 */
export function inferKind(values: readonly string[]): ColumnKind {
  const vals = values.map((v) => String(v ?? '').trim()).filter(Boolean);
  if (!vals.length) return 'text';
  if (vals.every((v) => /^(true|false|yes|no|x|✓)$/i.test(v))) return 'checkbox';
  if (vals.every((v) => /^-?[\d,]*\.?\d+%$/.test(v))) return 'percent';
  if (vals.every((v) => /^-?[\d,]*\.?\d+%?$/.test(v))) return 'number';
  if (vals.every((v) => CURRENCY.test(v) || /^-?[\d,]*\.?\d+$/.test(v)) && vals.some((v) => CURRENCY.test(v)))
    return 'currency';
  if (vals.every((v) => ISO_DATE.test(v))) return 'date';
  return 'text';
}

/** A column width from its name and values (tables.js fromMatrix: 24 + 8 per character, 100..320). */
export function autoWidth(name: string, values: readonly string[]): number {
  const longest = Math.max(name.length, ...values.slice(0, 50).map((v) => v.length), 4);
  return Math.max(TBL.minColW + 36, Math.min(320, 24 + longest * 8));
}

/** Options for fromMatrix. */
export interface FromMatrixOptions {
  /** First row holds column names. Default true. */
  header?: boolean;
  /** Table title. Default "Table". */
  title?: string;
  /** Id maker. */
  makeId?: MakeId;
}

/** Rows of strings -> a typed table (first row as column names when `header`). */
export function fromMatrix(m: readonly (readonly string[])[], opts: FromMatrixOptions = {}): TableData {
  const { header = true, title = 'Table', makeId = randomId } = opts;
  const width = Math.max(1, ...m.map((r) => r.length));
  const head = header ? (m[0] ?? []) : [];
  const body = header ? m.slice(1) : m;
  const cols: TableColumn[] = Array.from({ length: width }, (_, i) => {
    const vals = body.map((r) => (r[i] ?? '').trim()).filter(Boolean);
    const name = String(head[i] ?? '').trim() || colName(i);
    return { id: makeId('col'), name: name.slice(0, 60), kind: inferKind(vals), w: autoWidth(name, vals) };
  });
  const rows: TableRow[] = body.map((r) => ({
    id: makeId('row'),
    cells: Object.fromEntries(
      cols
        .map((c, i): [string, CellValue] => [c.id, c.kind === 'checkbox' ? readCheck(r[i] ?? '') : (r[i] ?? '')])
        .filter(([, v]) => v !== ''),
    ),
  }));
  return { title, cols, rows: rows.length ? rows : [{ id: makeId('row'), cells: {} }] };
}

/** A raw cell as text: checkboxes TRUE/FALSE, formulas as written. */
export const rawText = (v: CellValue | undefined, kind: ColumnKind): string =>
  kind === 'checkbox' ? (v ? 'TRUE' : 'FALSE') : String(v ?? '');

/** A table as rows of strings (raw: formulas as written). */
export function toMatrix(t: TableData, { header = true }: { header?: boolean } = {}): string[][] {
  const head = header ? [t.cols.map((c) => c.name)] : [];
  return [...head, ...t.rows.map((r) => t.cols.map((c) => rawText(r.cells[c.id], c.kind)))];
}

/**
 * The shown value of every cell (formulas worked out). Typed values in number, currency and percent columns are read
 * as numbers first (so "$1,200" and "12%" work in formulas); checkbox cells are booleans. (r, c) -> value or { error }.
 */
export function computeTable(t: Pick<TableData, 'cols' | 'rows'>): ComputedGrid {
  return computeGrid(
    t.rows.map((r) =>
      t.cols.map((c): RawCell => {
        const v = r.cells[c.id];
        if (c.kind === 'checkbox') return !!v;
        if (v === undefined || isFormula(v) || !NUMERIC_KINDS.has(c.kind)) return v ?? '';
        const n = readNumber(v, c.kind);
        return n ?? v;
      }),
    ),
  );
}

// ---------- CSV and TSV ----------

/** Parses CSV (or TSV with `sep`, or guessed from the first line). Quotes, doubled quotes, line breaks in quotes. */
export function parseDelimited(text: string, sep: string | null = null): string[][] {
  const s = String(text || '').replace(/\r\n?/g, '\n');
  const d = sep || (s.split('\n', 1)[0]!.includes('\t') ? '\t' : ',');
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') ((cur += '"'), i++);
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"' && cur === '') q = true;
    else if (ch === d) (row.push(cur), (cur = ''));
    else if (ch === '\n') (row.push(cur), rows.push(row), (row = []), (cur = ''));
    else cur += ch;
  }
  if (cur !== '' || row.length) (row.push(cur), rows.push(row));
  return rows;
}

/** Rows of strings -> CSV (or TSV with sep "\t": tabs and line breaks inside a value become spaces). */
export function toDelimited(m: readonly (readonly string[])[], sep = ','): string {
  const esc = (v: string) =>
    sep === '\t'
      ? String(v).replace(/[\t\n]/g, ' ')
      : /[",\n]/.test(String(v))
        ? `"${String(v).replace(/"/g, '""')}"`
        : String(v);
  return m.map((r) => r.map(esc).join(sep)).join('\n');
}

/** Text that looks like rows from a spreadsheet: two lines or more, tabs, the same number of columns. */
export function looksTabular(text: string): boolean {
  const lines = String(text || '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .split('\n');
  if (lines.length < 2 || !lines[0]!.includes('\t')) return false;
  const n = lines[0]!.split('\t').length;
  return n >= 2 && lines.every((l) => l.split('\t').length === n);
}

/** New rows from a re-imported source, keeping the ids (and widths) of columns whose names match (linked.js). */
export function mergeColumns(
  old: Pick<TableData, 'cols'>,
  next: Pick<TableData, 'cols' | 'rows'>,
): Pick<TableData, 'cols' | 'rows'> {
  const byName = new Map((old.cols || []).map((c) => [c.name.trim().toLowerCase(), c]));
  const cols = next.cols.map((c) => {
    const o = byName.get(c.name.trim().toLowerCase());
    return o ? { ...c, id: o.id, w: o.w || c.w } : c;
  });
  const idMap = Object.fromEntries(next.cols.map((c, i) => [c.id, cols[i]!.id]));
  const rows = next.rows.map((r) => ({
    ...r,
    cells: Object.fromEntries(Object.entries(r.cells).map(([k, v]) => [idMap[k] || k, v])),
  }));
  return { cols, rows };
}

// ---------- edits ----------

/** A rectangle of cells, inclusive, by row and column index. */
export interface CellRange {
  r0: number;
  r1: number;
  c0: number;
  c1: number;
}

/** Sets one cell. Checkbox columns store booleans. `r` and `c` are data indexes. */
export function setCell(t: TableData, r: number, c: number, v: CellValue): TableData {
  const col = t.cols[c];
  if (!col || !t.rows[r]) return t;
  const val = col.kind === 'checkbox' ? (typeof v === 'boolean' ? v : readCheck(v)) : v;
  return { ...t, rows: t.rows.map((row, i) => (i === r ? { ...row, cells: { ...row.cells, [col.id]: val } } : row)) };
}

/** Clears every cell in a range. `rows` optionally maps range rows to data rows (a filtered view). */
export function clearRange(t: TableData, range: CellRange, rows?: readonly number[]): TableData {
  const ids = new Set(t.cols.slice(range.c0, range.c1 + 1).map((c) => c.id));
  const hit = new Set<number>();
  for (let r = range.r0; r <= range.r1; r++) hit.add(rows ? rows[r]! : r);
  return {
    ...t,
    rows: t.rows.map((row, i) =>
      hit.has(i) ? { ...row, cells: Object.fromEntries(Object.entries(row.cells).filter(([k]) => !ids.has(k))) } : row,
    ),
  };
}

/** A range as TSV text: raw values (formulas as written), checkboxes TRUE/FALSE. `rows` maps view rows to data rows. */
export function copyRange(t: TableData, range: CellRange, rows?: readonly number[]): string {
  const m: string[][] = [];
  const cols = t.cols.slice(range.c0, range.c1 + 1);
  for (let r = range.r0; r <= range.r1; r++) {
    const row = t.rows[rows ? rows[r]! : r];
    if (row) m.push(cols.map((c) => rawText(row.cells[c.id], c.kind)));
  }
  return toDelimited(m, '\t');
}

/** Result of a paste: the next table and the range it filled (in view rows). */
export interface PasteResult {
  table: TableData;
  range: CellRange;
}

/**
 * Pastes TSV (or CSV when there is no tab) with its top-left at (r, c). Grows the table: new text columns named by
 * letter and new rows are added to fit. `rows` maps view rows to data rows; past the end of the view, rows are added at
 * the end of the table. Checkbox columns read true, yes, x, ✓ or 1 as checked. Returns null for empty text.
 */
export function pasteAt(
  t: TableData,
  r: number,
  c: number,
  text: string,
  opts: { rows?: readonly number[]; makeId?: MakeId } = {},
): PasteResult | null {
  const { makeId = randomId } = opts;
  const m = parseDelimited(text, text.includes('\t') ? '\t' : ',');
  if (!m.length) return null;
  const width = Math.max(...m.map((x) => x.length));
  const cols = [...t.cols];
  while (cols.length < c + width)
    cols.push({ id: makeId('col'), name: colName(cols.length), kind: 'text', w: TBL.colW });
  const rows = [...t.rows];
  const view = opts.rows ? [...opts.rows] : rows.map((_, i) => i);
  while (view.length < r + m.length) {
    rows.push({ id: makeId('row'), cells: {} });
    view.push(rows.length - 1);
  }
  const target = new Map<number, string[]>();
  m.forEach((src, i) => target.set(view[r + i]!, src));
  const next = rows.map((row, i) => {
    const src = target.get(i);
    if (!src) return row;
    const cells = { ...row.cells };
    src.forEach((v, j) => {
      const col = cols[c + j]!;
      cells[col.id] = col.kind === 'checkbox' ? readCheck(v) : v;
    });
    return { ...row, cells };
  });
  return { table: { ...t, cols, rows: next }, range: { r0: r, r1: r + m.length - 1, c0: c, c1: c + width - 1 } };
}

/** Inserts an empty row at `at` (default: the end). */
export function insertRow(t: TableData, at = t.rows.length, makeId: MakeId = randomId): TableData {
  return { ...t, rows: [...t.rows.slice(0, at), { id: makeId('row'), cells: {} }, ...t.rows.slice(at)] };
}

/** Copies row `i` below itself. */
export function duplicateRow(t: TableData, i: number, makeId: MakeId = randomId): TableData {
  const src = t.rows[i];
  if (!src) return t;
  return {
    ...t,
    rows: [...t.rows.slice(0, i + 1), { id: makeId('row'), cells: { ...src.cells } }, ...t.rows.slice(i + 1)],
  };
}

/** Deletes data rows `a..b` (inclusive). Deleting every row leaves one empty row (as in jody-app). */
export function deleteRows(t: TableData, a: number, b: number = a, makeId: MakeId = randomId): TableData {
  const idx: number[] = [];
  for (let i = Math.min(a, b); i <= Math.max(a, b); i++) idx.push(i);
  return deleteRowIndexes(t, idx, makeId);
}

/** Deletes the given data rows by index (a set of rows, not a span). Leaves one empty row if all go. */
export function deleteRowIndexes(t: TableData, idx: readonly number[], makeId: MakeId = randomId): TableData {
  const drop = new Set(idx);
  const rows = t.rows.filter((_, i) => !drop.has(i));
  return { ...t, rows: rows.length ? rows : [{ id: makeId('row'), cells: {} }] };
}

/** Inserts a text column at `at`, named by the letter of the column count (as jody-app does). */
export function insertColumn(t: TableData, at = t.cols.length, makeId: MakeId = randomId): TableData {
  const col: TableColumn = { id: makeId('col'), name: colName(t.cols.length), kind: 'text', w: TBL.colW };
  return { ...t, cols: [...t.cols.slice(0, at), col, ...t.cols.slice(at)] };
}

/** Deletes column `i` and its cells. The last column is never deleted. */
export function deleteColumn(t: TableData, i: number): TableData {
  const col = t.cols[i];
  if (t.cols.length <= 1 || !col) return t;
  return {
    ...t,
    cols: t.cols.filter((_, j) => j !== i),
    rows: t.rows.map((row) => ({
      ...row,
      cells: Object.fromEntries(Object.entries(row.cells).filter(([k]) => k !== col.id)),
    })),
  };
}

/** Renames column `i` (trimmed, at most 60 characters; blank keeps the old name). */
export function renameColumn(t: TableData, i: number, name: string): TableData {
  return { ...t, cols: t.cols.map((c, j) => (j === i ? { ...c, name: name.trim().slice(0, 60) || c.name } : c)) };
}

/** Changes column `i`'s type. To checkbox reads cells as booleans; from checkbox writes "TRUE" or blank. */
export function setColumnKind(t: TableData, i: number, kind: ColumnKind): TableData {
  const col = t.cols[i];
  if (!col) return t;
  const cols = t.cols.map((c, j) => (j === i ? { ...c, kind } : c));
  let rows = t.rows;
  if (kind === 'checkbox' && col.kind !== 'checkbox')
    rows = rows.map((row) => ({
      ...row,
      cells: { ...row.cells, [col.id]: readCheck(String(row.cells[col.id] ?? '')) },
    }));
  else if (kind !== 'checkbox' && col.kind === 'checkbox')
    rows = rows.map((row) => ({ ...row, cells: { ...row.cells, [col.id]: row.cells[col.id] ? 'TRUE' : '' } }));
  return { ...t, cols, rows };
}

/** Sets column `i`'s width, clamped to min..max. */
export function setColumnWidth(t: TableData, i: number, w: number): TableData {
  return {
    ...t,
    cols: t.cols.map((c, j) => (j === i ? { ...c, w: Math.round(clamp(w, TBL.minColW, TBL.maxColW)) } : c)),
  };
}

/** Moves column `from` to index `to` (the index it ends up at). Formulas are not rewritten (refs are positional). */
export function moveColumn(t: TableData, from: number, to: number): TableData {
  if (from === to || !t.cols[from]) return t;
  const cols = [...t.cols];
  const [c] = cols.splice(from, 1);
  cols.splice(clamp(to, 0, cols.length), 0, c!);
  return { ...t, cols };
}

/** Sort direction: 1 ascending (A to Z), -1 descending. */
export type SortDir = 1 | -1;

/**
 * Sorts the stored rows by column `i` (a destructive reorder, as in jody-app). Stable, blanks and errors last in both
 * directions, numeric for number, currency, percent and checkbox columns, otherwise `localeCompare` with numeric
 * collation. Compares shown values, so formulas sort by their result.
 */
export function sortRows(t: TableData, i: number, dir: SortDir, computed: ComputedGrid = computeTable(t)): TableData {
  const col = t.cols[i];
  if (!col) return t;
  const num = NUMERIC_KINDS.has(col.kind) || col.kind === 'checkbox';
  const keyed = t.rows.map((row, r) => {
    const v = computed(r, i);
    const k = v && typeof v === 'object' ? '' : v;
    return { row, k };
  });
  const blank = (x: unknown) => x === '' || x === null || x === undefined;
  keyed.sort((a, b) => {
    const x = a.k;
    const y = b.k;
    if (blank(x) && !blank(y)) return 1;
    if (blank(y) && !blank(x)) return -1;
    if (blank(x) && blank(y)) return 0;
    if (num) {
      const nx = Number(x);
      const ny = Number(y);
      if (Number.isNaN(nx) || Number.isNaN(ny))
        return String(x).localeCompare(String(y), undefined, { numeric: true }) * dir;
      return (nx - ny) * dir;
    }
    return String(x).localeCompare(String(y), undefined, { numeric: true }) * dir;
  });
  return { ...t, rows: keyed.map((k) => k.row) };
}

/** Clamps v to a..b. */
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
