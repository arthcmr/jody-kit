// What a table holds, so it can become key numbers and charts. Port of jody-app tables/profile.js (D-80). Pure: no DOM, no
// store. Cells of formula strings ("=B1*C1") are worked out with `evalFormula`, or by the `resolve` option.
//
//   profileColumns(table)  columns with a role (measure, time, category, text), a unit (money, percent, count), stats
//   candidates(p)          the key numbers and charts that make sense for it
//   overTime / byCategory / kpiValue   compute one chart or one key number from the profile
//
// Charts are one series each (one axis, one hue): a line over time, or ranked bars for a category.
import { evalFormula } from './formula';
import { formatValue, type Grain, type ValueUnit } from './format';
import type {
  Candidates,
  CategoryBars,
  ChartCandidate,
  ChartDataTable,
  KpiCandidate,
  KpiResult,
  ProfiledColumn,
  TableProfile,
  TimeSeries,
} from './types';

const DAY = 86400000;
const CUR = /^(US\$|R\$|C\$|A\$|\$|€|£|¥|₹|CHF)\s?/;
const MONEY_NAME =
  /revenue|sales|price|cost|amount|spend|spent|budget|mrr|arr|income|expense|profit|fee|salary|invoice|paid|payment|value|charge|refund|gmv|payout|\$|€|£|\b(usd|eur|gbp|brl|cad|aud|jpy|inr|chf)\b/i;
// a currency named in the column ("Total Charged (USD)") gives its symbol
const NAME_CUR: Record<string, string> = {
  usd: '$',
  eur: '€',
  gbp: '£',
  brl: 'R$',
  cad: 'C$',
  aud: 'A$',
  jpy: '¥',
  inr: '₹',
  chf: 'CHF ',
};
const curOfName = (name: string): string | null => {
  const m = String(name)
    .match(/\b(usd|eur|gbp|brl|cad|aud|jpy|inr|chf)\b/i)?.[1]
    ?.toLowerCase();
  return (m && NAME_CUR[m]) || null;
};
const PCT_NAME = /%|percent|rate|ratio|margin|share|conversion|churn|growth/i;
const TIME_NAME = /date|day|week|month|year|time|period|quarter|created|updated|due|when/i;
const STATUS_NAME = /status|stage|state|progress|phase/i;
const DONE = /^(done|complete|completed|closed|shipped|won|paid|resolved|live|launched|finished|yes|true)$/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const GRAINS: Grain[] = ['day', 'week', 'month', 'quarter', 'year'];

/** A cell as a number, or null. Reads $1,234.50 / 1.234,50 / 12% / 1.2k / 3M / (500) / −4. Pure. */
export function readNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = v.trim().replace(/−/g, '-');
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1).trim();
  }
  if (s.startsWith('-')) {
    neg = !neg;
    s = s.slice(1).trim();
  }
  s = s
    .replace(CUR, '')
    .replace(/\s?(USD|EUR|GBP|BRL|CAD)$/i, '')
    .replace(/%$/, '')
    .trim();
  let mult = 1;
  const suf = s.match(/^(.*\d)\s?([kKmMbB])$/);
  if (suf) {
    s = suf[1] as string;
    mult = ({ k: 1e3, m: 1e6, b: 1e9 } as Record<string, number>)[(suf[2] as string).toLowerCase()] as number;
  }
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s))
    s = s.replace(/\./g, '').replace(',', '.'); // 1.234,50
  else if (/^\d+,\d{1,2}$/.test(s))
    s = s.replace(',', '.'); // 12,5
  else s = s.replace(/,(?=\d{3}(\D|$))/g, ''); // 1,234,567.8
  if (!/^\d*\.?\d+(e[+-]?\d+)?$/i.test(s)) return null;
  const n = Number(s) * mult;
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}

/** A cell as a time (ms, UTC midnight), or null. ISO, 2026-01, 1/31/2026 (31/1/2026 when the day is over 12), Jan 2026, January 5, 2026. Pure. */
export function readDate(v: unknown, dayFirst = false): number | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  const ok = (y: number, mo: number, d: number): number | null => {
    if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const t = Date.UTC(y, mo - 1, d);
    return new Date(t).getUTCDate() === d ? t : null;
  };
  const mi = (name: string): number => MONTHS.indexOf(name.slice(0, 3).toLowerCase());
  let m = s.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?(?:[T ][\d:.]+Z?)?$/) || s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (m) return ok(+(m[1] as string), +(m[2] as string), +(m[3] || 1));
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (m) {
    let a = +(m[1] as string);
    let b = +(m[2] as string);
    const y = (m[3] as string).length === 2 ? 2000 + +(m[3] as string) : +(m[3] as string);
    if (dayFirst || a > 12) [a, b] = [b, a];
    return ok(y, a, b);
  }
  m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m && mi(m[1] as string) >= 0) return ok(+(m[3] as string), mi(m[1] as string) + 1, +(m[2] as string));
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/);
  if (m && mi(m[2] as string) >= 0) return ok(+(m[3] as string), mi(m[2] as string) + 1, +(m[1] as string));
  m = s.match(/^([A-Za-z]{3,9})\.?,?\s+(\d{4})$/);
  if (m && mi(m[1] as string) >= 0) return ok(+(m[2] as string), mi(m[1] as string) + 1, 1);
  m = s.match(/^Q([1-4])\s+(\d{4})$/i) || s.match(/^(\d{4})\s+Q([1-4])$/i);
  if (m)
    return /^Q/i.test(s)
      ? ok(+(m[2] as string), (+(m[1] as string) - 1) * 3 + 1, 1)
      : ok(+(m[1] as string), (+(m[2] as string) - 1) * 3 + 1, 1);
  return null;
}

export interface ProfileOptions {
  /** Reads one cell. Defaults to the cell as given, with "=" formulas worked out by `evalFormula`. */
  resolve?: (raw: unknown, ctx: { row: number; col: number; table: ChartDataTable }) => unknown;
}

/** The shown values of a table, as rows of plain values (formulas worked out). */
function readValues(t: ChartDataTable, opts: ProfileOptions): (string | number | boolean)[][] {
  const cache = new Map<string, unknown>();
  const cellAt = (r: number, c: number): unknown => {
    const key = `${r}:${c}`;
    if (cache.has(key)) return cache.get(key);
    cache.set(key, '');
    const col = t.columns[c];
    const row = t.rows[r];
    let v: unknown = col && row ? row.cells[col.id] : '';
    if (opts.resolve) v = opts.resolve(v, { row: r, col: c, table: t });
    else if (typeof v === 'string' && v.startsWith('=')) v = evalFormula(v, (cc, rr) => cellAt(rr, cc)) ?? '';
    cache.set(key, v);
    return v;
  };
  return t.rows.map((_, r) =>
    t.columns.map((c, ci) => {
      const v = cellAt(r, ci);
      if (v && typeof v === 'object') return '';
      return c.kind === 'check'
        ? !!v
        : v == null
          ? ''
          : typeof v === 'number' || typeof v === 'boolean'
            ? v
            : String(v);
    }),
  );
}

/**
 * Columns with their role and stats. Pure.
 * `role`: `time` (dates, or years in a time-named column), `measure` (numbers), `category` (a few repeated strings or a
 * checkbox), `text` (everything else, including id-like numbers), `empty`.
 */
export function profileColumns(t: ChartDataTable, opts: ProfileOptions = {}): TableProfile {
  const vals = readValues(t, opts);
  const n = vals.length;
  const columns: ProfiledColumn[] = t.columns.map((c, ci) => {
    const raw = vals.map((r) => r[ci] as string | number | boolean);
    const filled = raw.filter((v) => v !== '' && v !== null && v !== undefined);
    const name = c.name || `Column ${ci + 1}`;
    const base = { id: c.id, name, index: ci, filled: filled.length };
    if (!filled.length) return { ...base, role: 'empty' as const };
    if (c.kind === 'check' || filled.every((v) => typeof v === 'boolean')) {
      const yes = raw.filter((v) => v === true).length;
      return {
        ...base,
        role: 'category' as const,
        check: true,
        distinct: 2,
        top: [
          { v: 'Yes', n: yes },
          { v: 'No', n: n - yes },
        ],
      };
    }
    const strs = filled.map((v) => String(v));
    // dates: day-first when any value only reads that way
    const dayFirst = strs.some(
      (s) => /^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}$/.test(s) && +(s.split(/[/.-]/)[0] as string) > 12,
    );
    const dates = strs.map((s) => readDate(s, dayFirst));
    if (
      dates.filter((d) => d !== null).length >= Math.max(2, filled.length * 0.8) &&
      !filled.every((v) => typeof v === 'number')
    ) {
      const ds = dates.filter((d): d is number => d !== null);
      // the dates' own resolution: monthly data (all on the 1st) is never split into weeks
      const day1 = ds.every((d) => new Date(d).getUTCDate() === 1);
      const own: Grain =
        day1 && ds.every((d) => new Date(d).getUTCMonth() === 0)
          ? 'year'
          : day1 && ds.every((d) => new Date(d).getUTCMonth() % 3 === 0) && strs.some((x) => /q[1-4]/i.test(x))
            ? 'quarter'
            : day1
              ? 'month'
              : 'day';
      // a column named Week (or Month, Quarter, Year) is read at least at that grain
      const named: Grain = /\bweek/i.test(name)
        ? 'week'
        : /\bmonth/i.test(name)
          ? 'month'
          : /\bquarter/i.test(name)
            ? 'quarter'
            : /\byear/i.test(name)
              ? 'year'
              : 'day';
      const res = GRAINS[Math.max(GRAINS.indexOf(own), GRAINS.indexOf(named))] as Grain;
      return { ...base, role: 'time' as const, dayFirst, res, min: Math.min(...ds), max: Math.max(...ds) };
    }
    const nums = filled.map(readNumber);
    const numeric = nums.filter((x): x is number => x !== null);
    if (numeric.length >= Math.max(1, filled.length * 0.8)) {
      // a year column (2019, 2020...) is time, not a measure
      if (TIME_NAME.test(name) && numeric.every((x) => Number.isInteger(x) && x >= 1900 && x <= 2200)) {
        return {
          ...base,
          role: 'time' as const,
          years: true,
          res: 'year' as Grain,
          min: Date.UTC(Math.min(...numeric), 0, 1),
          max: Date.UTC(Math.max(...numeric), 0, 1),
        };
      }
      const sym = strs.map((s) => s.trim().match(CUR)?.[1]).find(Boolean) || curOfName(name);
      const pctCells = strs.filter((s) => /%\s*$/.test(s)).length;
      const unit: ValueUnit =
        sym || (MONEY_NAME.test(name) && !PCT_NAME.test(name))
          ? 'money'
          : pctCells >= numeric.length * 0.5 || PCT_NAME.test(name)
            ? 'percent'
            : 'count';
      // an id-like column (1, 2, 3... unique integers in order) is not worth adding up
      const idLike =
        /^(id|#|no\.?|number|row)$/i.test(name.trim()) ||
        (numeric.length > 3 && numeric.every((x, i) => x === (numeric[0] as number) + i));
      const sum = numeric.reduce((a, b) => a + b, 0);
      return {
        ...base,
        role: idLike ? ('text' as const) : ('measure' as const),
        unit,
        currency: sym || null,
        sum,
        mean: sum / numeric.length,
        min: Math.min(...numeric),
        max: Math.max(...numeric),
        count: numeric.length,
      };
    }
    const counts = new Map<string, number>();
    for (const s of strs) counts.set(s.trim(), (counts.get(s.trim()) || 0) + 1);
    const distinct = counts.size;
    const top = [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([v, k]) => ({ v, n: k }));
    const isCat = distinct >= 2 && distinct <= Math.max(12, Math.min(40, n * 0.5)) && distinct < filled.length;
    return {
      ...base,
      role: isCat ? ('category' as const) : ('text' as const),
      distinct,
      top,
      status: isCat && STATUS_NAME.test(name),
    };
  });
  return { title: t.title || 'Table', rows: n, columns, vals };
}

/** The time grain for a span (never finer than the dates' own resolution `res`): day, week, month, quarter or year. Pure. */
export function grainFor(min: number, max: number, res: Grain = 'day'): Grain {
  const days = (max - min) / DAY;
  const g: Grain =
    days <= 45 ? 'day' : days <= 200 ? 'week' : days <= 1100 ? 'month' : days <= 2200 ? 'quarter' : 'year';
  return GRAINS[Math.max(GRAINS.indexOf(g), GRAINS.indexOf(res))] as Grain;
}
const grainOf = (tc: ProfiledColumn): Grain => grainFor(tc.min as number, tc.max as number, tc.res);

/** The start of the period a time falls in (weeks start on Monday). Pure. */
export function bucket(ms: number, grain: Grain): number {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (grain === 'day') return Date.UTC(y, m, d.getUTCDate());
  if (grain === 'week') return Date.UTC(y, m, d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  if (grain === 'month') return Date.UTC(y, m, 1);
  if (grain === 'quarter') return Date.UTC(y, m - (m % 3), 1);
  return Date.UTC(y, 0, 1);
}

/** The start of the period after the one starting at `t`. Pure. */
export function periodEnd(t: number, grain: Grain): number {
  const d = new Date(t);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (grain === 'day') return t + DAY;
  if (grain === 'week') return t + 7 * DAY;
  if (grain === 'month') return Date.UTC(y, m + 1, 1);
  if (grain === 'quarter') return Date.UTC(y, m + 3, 1);
  return Date.UTC(y + 1, 0, 1);
}

const colOf = (p: TableProfile, id: string | null | undefined): ProfiledColumn | undefined =>
  id ? p.columns.find((c) => c.id === id) : undefined;
const cell = (p: TableProfile, row: number, c: ProfiledColumn): string | number | boolean =>
  (p.vals[row] as (string | number | boolean)[])[c.index] as string | number | boolean;
function timeOf(p: TableProfile, row: number, tc: ProfiledColumn): number | null {
  const v = cell(p, row, tc);
  if (tc.years) {
    const y = readNumber(v);
    return y === null ? null : Date.UTC(y, 0, 1);
  }
  return readDate(typeof v === 'number' ? String(v) : v, tc.dayFirst);
}
type Agg = 'sum' | 'avg' | 'count';
const aggregate = (xs: number[], how: Agg): number =>
  how === 'count'
    ? xs.length
    : how === 'avg'
      ? xs.reduce((a, b) => a + b, 0) / xs.length
      : xs.reduce((a, b) => a + b, 0);
const aggFor = (m: ProfiledColumn | undefined): Agg => (!m ? 'count' : m.unit === 'percent' ? 'avg' : 'sum');

/** Points over time `[{ t, v }]` for a measure (or a count of rows), one per period, oldest first. Pure. */
export function overTime(
  p: TableProfile,
  timeId: string,
  measureId: string | null,
  grain: Grain | null = null,
): TimeSeries {
  const tc = colOf(p, timeId);
  const mc = colOf(p, measureId);
  if (!tc) return { grain: 'month', points: [] };
  const g = grain || grainOf(tc);
  const by = new Map<number, number[]>();
  for (let r = 0; r < p.rows; r++) {
    const t = timeOf(p, r, tc);
    if (t === null) continue;
    const k = bucket(t, g);
    const x = mc ? readNumber(cell(p, r, mc)) : 1;
    if (x === null) continue;
    const list = by.get(k);
    if (list) list.push(x);
    else by.set(k, [x]);
  }
  const how = aggFor(mc);
  const points = [...by]
    .sort((a, b) => a[0] - b[0])
    .map(([t, xs]) => ({ t, v: aggregate(xs, how) }) as TimeSeries['points'][number]);
  // The last period is unfinished when the dates are finer than the grain and stop before it ends (data to a Monday, by
  // week: one day of seven). It is drawn as "so far" and key numbers compare the last full one.
  const last = points[points.length - 1];
  if (
    last &&
    GRAINS.indexOf(tc.res || 'day') < GRAINS.indexOf(g) &&
    bucket(tc.max as number, g) === last.t &&
    periodEnd(last.t, g) - DAY > bucket(tc.max as number, 'day')
  )
    last.partial = true;
  return { grain: g, agg: how, points };
}

/** Ranked bars `[{ label, v, n }]` for a category: largest first, the rest folded into "Other (n)" past `top`. Pure. */
export function byCategory(p: TableProfile, catId: string, measureId: string | null, top = 8): CategoryBars {
  const cc = colOf(p, catId);
  const mc = colOf(p, measureId);
  if (!cc) return { bars: [] };
  const by = new Map<string, number[]>();
  for (let r = 0; r < p.rows; r++) {
    const raw = cell(p, r, cc);
    const k = cc.check ? (raw ? 'Yes' : 'No') : String(raw ?? '').trim() || '(blank)';
    const x = mc ? readNumber(cell(p, r, mc)) : 1;
    if (x === null) continue;
    const list = by.get(k);
    if (list) list.push(x);
    else by.set(k, [x]);
  }
  const how = aggFor(mc);
  const all = [...by].map(([label, xs]) => ({ label, v: aggregate(xs, how), n: xs.length })).sort((a, b) => b.v - a.v);
  if (all.length <= top) return { agg: how, bars: all };
  const rest = all.slice(top - 1);
  const other =
    how === 'avg'
      ? rest.reduce((a, b) => a + b.v * b.n, 0) / rest.reduce((a, b) => a + b.n, 0)
      : rest.reduce((a, b) => a + b.v, 0);
  return {
    agg: how,
    bars: [
      ...all.slice(0, top - 1),
      { label: `Other (${rest.length})`, v: other, n: rest.reduce((a, b) => a + b.n, 0), other: true },
    ],
  };
}

/** A number for a key number spec, with the previous period's when there is time. Pure. */
export function kpiValue(
  p: TableProfile,
  k: Pick<KpiCandidate, 'kind' | 'measure' | 'time' | 'grain' | 'cat' | 'value'>,
): KpiResult {
  if (k.kind === 'rows') return { value: p.rows };
  if (k.kind === 'share') {
    const c = colOf(p, k.cat);
    if (!c) return { value: null };
    const yes = p.vals.filter((r) => {
      const v = r[c.index];
      return c.check ? v === true : DONE.test(String(v ?? '').trim()) || String(v ?? '').trim() === k.value;
    }).length;
    return { value: p.rows ? (yes / p.rows) * 100 : null, of: `${yes} of ${p.rows}` };
  }
  const mc = colOf(p, k.measure);
  if (!mc) return { value: null };
  if (k.kind === 'latest' && k.time) {
    const s = overTime(p, k.time, k.measure ?? null, k.grain ?? null);
    // an unfinished last period is left out (compared with a full one it always looks like a drop)
    const lastPoint = s.points[s.points.length - 1];
    const pts = lastPoint?.partial && s.points.length > 2 ? s.points.slice(0, -1) : s.points;
    if (!pts.length) return { value: null };
    const last = pts[pts.length - 1] as TimeSeries['points'][number];
    const prev = pts.length > 1 ? (pts[pts.length - 2] as TimeSeries['points'][number]) : null;
    return {
      value: last.v,
      prev: prev?.v ?? null,
      period: s.grain,
      at: last.t,
      full: pts !== s.points,
      spark: pts.slice(-12).map((x) => x.v),
    };
  }
  const xs = p.vals.map((r) => readNumber(r[mc.index])).filter((x): x is number => x !== null);
  return { value: xs.length || k.kind !== 'avg' ? aggregate(xs, k.kind === 'avg' ? 'avg' : 'sum') : null };
}

/**
 * The key numbers and charts that make sense for this table, each with an id, a label and its computed value, so a model
 * (or the rules) can choose among them without doing any arithmetic. Pure.
 */
export function candidates(p: TableProfile): Candidates {
  const measures = p.columns.filter((c) => c.role === 'measure');
  const times = p.columns.filter((c) => c.role === 'time' && (c.max as number) > (c.min as number));
  const cats = p.columns.filter((c) => c.role === 'category' && (c.distinct as number) >= 2);
  const time = times[0] || null;
  const rank = (m: ProfiledColumn): number =>
    (m.unit === 'money' ? 0 : m.unit === 'count' ? 1 : 2) + (MONEY_NAME.test(m.name) ? -0.5 : 0);
  const ms = [...measures].sort((a, b) => rank(a) - rank(b) || a.index - b.index).slice(0, 4);
  const kpis: KpiCandidate[] = [];
  const charts: ChartCandidate[] = [];
  let i = 0;
  for (const m of ms) {
    if (time) {
      const last = overTime(p, time.id, m.id).points.at(-1);
      kpis.push({
        id: `k${++i}`,
        kind: 'latest',
        measure: m.id,
        time: time.id,
        grain: grainOf(time),
        label: `${m.name}, last ${last?.partial ? 'full ' : ''}${grainOf(time)}`,
      });
    }
    kpis.push({
      id: `k${++i}`,
      kind: m.unit === 'percent' ? 'avg' : 'sum',
      measure: m.id,
      label: m.unit === 'percent' ? `Average ${m.name}` : `Total ${m.name}`,
    });
  }
  for (const c of cats.filter((x) => x.status || x.check).slice(0, 2)) {
    const done = c.check ? 'Yes' : c.top?.find((t) => DONE.test(t.v))?.v;
    if (done)
      kpis.push({ id: `k${++i}`, kind: 'share', cat: c.id, value: done, label: c.check ? `${c.name}` : `${done}` });
  }
  kpis.push({ id: `k${++i}`, kind: 'rows', label: 'Rows' });
  let j = 0;
  if (time) {
    for (const m of ms.slice(0, 3))
      charts.push({ id: `c${++j}`, type: 'line', x: time.id, y: m.id, label: `${m.name} by ${grainOf(time)}` });
    if (!ms.length)
      charts.push({ id: `c${++j}`, type: 'line', x: time.id, y: null, label: `Rows by ${grainOf(time)}` });
  }
  for (const c of cats.slice(0, 3)) {
    for (const m of ms.slice(0, 2))
      charts.push({ id: `c${++j}`, type: 'bar', x: c.id, y: m.id, label: `${m.name} by ${c.name}` });
    charts.push({ id: `c${++j}`, type: 'bar', x: c.id, y: null, label: `Rows by ${c.name}` });
  }
  // each with its value
  for (const k of kpis) {
    const v = kpiValue(p, k);
    const unit: ValueUnit | undefined =
      k.kind === 'share' ? 'percent' : k.kind === 'rows' ? 'count' : colOf(p, k.measure)?.unit;
    const cur = k.measure ? (colOf(p, k.measure)?.currency ?? null) : null;
    k.unit = unit;
    k.currency = cur;
    k.text =
      formatValue(v.value, unit, cur) +
      (v.prev !== undefined && v.prev !== null ? ` (previous ${v.period}: ${formatValue(v.prev, unit, cur)})` : '') +
      (v.of ? ` (${v.of})` : '');
  }
  for (const c of charts) {
    const m = colOf(p, c.y);
    if (c.type === 'line') {
      const s = overTime(p, c.x, c.y);
      const first = s.points[0];
      const last = s.points[s.points.length - 1];
      c.text =
        first && last
          ? `${s.points.length} ${s.grain}s, first ${formatValue(first.v, m?.unit, m?.currency)}, last ${formatValue(last.v, m?.unit, m?.currency)}${last.partial ? ` (that ${s.grain} is not over yet)` : ''}, high ${formatValue(Math.max(...s.points.map((x) => x.v)), m?.unit, m?.currency)}`
          : 'no points';
      c.ok = s.points.length >= 3;
    } else {
      const s = byCategory(p, c.x, c.y);
      c.text = s.bars
        .slice(0, 5)
        .map((b) => `${b.label} ${formatValue(b.v, m?.unit, m?.currency)}`)
        .join(', ');
      c.ok = s.bars.length >= 2;
    }
  }
  return { kpis, charts: charts.filter((c) => c.ok) };
}

/** A short fingerprint of a table's content (FNV-1a), to tell when a written note is out of date. Pure. */
export function dataKey(t: ChartDataTable): string {
  const s = JSON.stringify([t.columns?.map((c) => c.id), t.rows?.map((r) => r.cells)]);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
