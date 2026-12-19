// Pure filter model: state shape, schema, transitions and `applyFilters`. No React, no DOM, no storage.
// The app decides where the state lives (component state, a URL, a store); this file only describes and applies it.
import { addDays, todayISO, type ISODate } from '../forms/dateMath';

/** Preset ranges for date filters. `custom` keeps whatever `start` and `end` hold. */
export type DatePreset = 'today' | '7d' | '30d' | 'custom';

/** A chosen date range. `start` and `end` are inclusive ISO days; either may be null for an open end. */
export interface DateFilterValue {
  /** Which preset produced the range, or `custom` for picked days. */
  preset: DatePreset;
  /** First day, or null for no lower bound. */
  start: ISODate | null;
  /** Last day, or null for no upper bound. */
  end: ISODate | null;
}

/** Sort choice: the key of one `SortDef` and a direction. */
export interface SortValue {
  /** Id of the sort definition. */
  key: string;
  /** Direction. */
  dir: 'asc' | 'desc';
}

/** The whole filter state. Plain JSON, safe to persist. Absent keys mean "not filtered". */
export interface FilterState {
  /** Free text. Every word must appear in at least one searched field. */
  query: string;
  /** Selected option values per facet id. An empty array or a missing key means no restriction. */
  facets: Record<string, string[]>;
  /** Chosen `[min, max]` per numeric range id (inclusive). */
  ranges: Record<string, [number, number]>;
  /** Chosen date range per date filter id. */
  dates: Record<string, DateFilterValue>;
  /** Current sort, or null for the source order. */
  sort: SortValue | null;
}

/** One selectable value of a facet. */
export interface FacetOption {
  /** Value stored in `FilterState.facets`. */
  value: string;
  /** Visible label. */
  label: string;
}

/** A categorical filter (status, owner, tags). Values inside one facet are OR, facets are AND. */
export interface FacetDef<T = any> {
  /** Unique id; also the key in `FilterState.facets`. */
  id: string;
  /** Visible name of the group. */
  label: string;
  /** The choices. */
  options: ReadonlyArray<FacetOption>;
  /** Pick several (default true). With false, choosing one replaces the previous choice. */
  multiple?: boolean;
  /** Reads the item's value or values (default `item[id]`). */
  get?: (item: T) => string | ReadonlyArray<string> | null | undefined;
}

/** A numeric range filter (budget, score, duration). */
export interface RangeDef<T = any> {
  /** Unique id; also the key in `FilterState.ranges`. */
  id: string;
  /** Visible name. */
  label: string;
  /** Lowest allowed value. */
  min: number;
  /** Highest allowed value. */
  max: number;
  /** Slider step (default 1). */
  step?: number;
  /** Formats a value for display. */
  format?: (value: number) => string;
  /** Reads the item's number (default `item[id]`). */
  get?: (item: T) => number | null | undefined;
}

/** A date filter. */
export interface DateDef<T = any> {
  /** Unique id; also the key in `FilterState.dates`. */
  id: string;
  /** Visible name. */
  label: string;
  /** Presets offered (default `today`, `7d`, `30d`, `custom`). */
  presets?: ReadonlyArray<DatePreset>;
  /** Reads an ISO date or date-time (default `item[id]`). Only the first ten characters are compared. */
  get?: (item: T) => string | null | undefined;
}

/** A way to order the items. */
export interface SortDef<T = any> {
  /** Unique id. */
  id: string;
  /** Visible name. */
  label: string;
  /** Reads the value to compare (default `item[id]`). Missing values always sort last. */
  get?: (item: T) => string | number | null | undefined;
  /** Direction used the first time this sort is chosen (default `asc`). */
  defaultDir?: 'asc' | 'desc';
}

/** What can be filtered, and how to read each field off an item. */
export interface FilterSchema<T = any> {
  /** Text fields searched by `query`. Strings read `item[name]`; functions return the text. */
  search?: ReadonlyArray<string | ((item: T) => string | null | undefined)>;
  /** Categorical filters. */
  facets?: ReadonlyArray<FacetDef<T>>;
  /** Numeric range filters. */
  ranges?: ReadonlyArray<RangeDef<T>>;
  /** Date filters. */
  dates?: ReadonlyArray<DateDef<T>>;
  /** Sort choices. */
  sorts?: ReadonlyArray<SortDef<T>>;
}

/** Everything cleared: no query, no choices, source order. */
export function emptyFilterState(): FilterState {
  return { query: '', facets: {}, ranges: {}, dates: {}, sort: null };
}

// ---- reading -------------------------------------------------------------------------------------------------------

function read(item: unknown, id: string): unknown {
  return item && typeof item === 'object' ? (item as Record<string, unknown>)[id] : undefined;
}

function asList(v: unknown): string[] {
  if (v === null || v === undefined || v === '') return [];
  return (Array.isArray(v) ? v : [v]).map((x) => String(x));
}

/** The facet values an item carries. */
export function facetValues<T>(item: T, def: FacetDef<T>): string[] {
  return asList(def.get ? def.get(item) : read(item, def.id));
}

function rangeValue<T>(item: T, def: RangeDef<T>): number | null {
  const v = def.get ? def.get(item) : read(item, def.id);
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function dateValue<T>(item: T, def: DateDef<T>): ISODate | null {
  const v = def.get ? def.get(item) : read(item, def.id);
  return typeof v === 'string' && v.length >= 10 ? v.slice(0, 10) : null;
}

function searchText<T>(item: T, schema: FilterSchema<T>): string {
  const parts: string[] = [];
  for (const f of schema.search ?? []) {
    const v = typeof f === 'function' ? f(item) : read(item, f);
    if (v !== null && v !== undefined) parts.push(String(v));
  }
  return parts.join(' ').toLowerCase();
}

// ---- date presets --------------------------------------------------------------------------------------------------

/** Turns a preset into days. `today` is one day, `7d` and `30d` end today and include it. `custom` has no days. */
export function presetRange(preset: DatePreset, today: ISODate = todayISO()): DateFilterValue {
  if (preset === 'today') return { preset, start: today, end: today };
  if (preset === '7d') return { preset, start: addDays(today, -6), end: today };
  if (preset === '30d') return { preset, start: addDays(today, -29), end: today };
  return { preset: 'custom', start: null, end: null };
}

/** True when the value restricts anything (has at least one bound). */
export function isDateActive(v: DateFilterValue | null | undefined): boolean {
  return !!v && (v.start !== null || v.end !== null);
}

/** True when the range is narrower than the definition's full span. */
export function isRangeActive(def: Pick<RangeDef, 'min' | 'max'>, v: readonly [number, number] | undefined): boolean {
  return !!v && (v[0] > def.min || v[1] < def.max);
}

// ---- predicates ----------------------------------------------------------------------------------------------------

/** Which parts of the state `matches` should skip. Used to count facet options against the other filters. */
export interface MatchOptions {
  /** Facet id to leave out. */
  skipFacet?: string;
}

/** Does one item pass every active filter? */
export function matches<T>(item: T, state: FilterState, schema: FilterSchema<T>, opts: MatchOptions = {}): boolean {
  const words = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length > 0) {
    const text = searchText(item, schema);
    if (!words.every((w) => text.includes(w))) return false;
  }
  for (const def of schema.facets ?? []) {
    if (def.id === opts.skipFacet) continue;
    const chosen = state.facets[def.id];
    if (!chosen || chosen.length === 0) continue;
    const have = facetValues(item, def);
    if (!chosen.some((c) => have.includes(c))) return false;
  }
  for (const def of schema.ranges ?? []) {
    const r = state.ranges[def.id];
    if (!isRangeActive(def, r)) continue;
    const v = rangeValue(item, def);
    if (v === null || v < r![0] || v > r![1]) return false;
  }
  for (const def of schema.dates ?? []) {
    const d = state.dates[def.id];
    if (!d || !isDateActive(d)) continue;
    const v = dateValue(item, def);
    if (v === null) return false;
    if (d.start && v < d.start) return false;
    if (d.end && v > d.end) return false;
  }
  return true;
}

function compareValues(a: string | number | null | undefined, b: string | number | null | undefined): number {
  const am = a === null || a === undefined || a === '';
  const bm = b === null || b === undefined || b === '';
  if (am || bm) return am === bm ? 0 : am ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

/** Stable sort by the chosen definition. Missing values stay last in both directions. Returns a new array. */
export function applySort<T>(items: ReadonlyArray<T>, sort: SortValue | null, schema: FilterSchema<T>): T[] {
  const def = sort ? schema.sorts?.find((s) => s.id === sort.key) : undefined;
  if (!sort || !def) return items.slice();
  const read1 = (it: T) => (def.get ? def.get(it) : (read(it, def.id) as string | number | null | undefined));
  const sign = sort.dir === 'desc' ? -1 : 1;
  return items
    .map((it, i) => ({ it, i, v: read1(it) }))
    .sort((x, y) => {
      const xm = x.v === null || x.v === undefined || x.v === '';
      const ym = y.v === null || y.v === undefined || y.v === '';
      if (xm || ym) return xm === ym ? x.i - y.i : xm ? 1 : -1;
      return sign * compareValues(x.v, y.v) || x.i - y.i;
    })
    .map((x) => x.it);
}

/** Filters and sorts. Pure: never mutates the input, keeps source order when no sort is set. */
export function applyFilters<T>(items: ReadonlyArray<T>, state: FilterState, schema: FilterSchema<T>): T[] {
  return applySort(
    items.filter((it) => matches(it, state, schema)),
    state.sort,
    schema,
  );
}

/**
 * Items per option of one facet, counted with every other filter applied but not this facet's own selection, so the
 * numbers say what choosing the option would add.
 */
export function facetCounts<T>(
  items: ReadonlyArray<T>,
  state: FilterState,
  schema: FilterSchema<T>,
  facetId: string,
): Record<string, number> {
  const def = schema.facets?.find((f) => f.id === facetId);
  const out: Record<string, number> = {};
  if (!def) return out;
  for (const o of def.options) out[o.value] = 0;
  for (const it of items) {
    if (!matches(it, state, schema, { skipFacet: facetId })) continue;
    for (const v of new Set(facetValues(it, def))) if (v in out) out[v] += 1;
  }
  return out;
}

// ---- transitions (all return a new state, never mutate) ---------------------------------------------------------------

/** Sets the text. */
export function setQuery(state: FilterState, query: string): FilterState {
  return state.query === query ? state : { ...state, query };
}

/** Replaces the selection of one facet. An empty list removes the key. */
export function setFacet(state: FilterState, id: string, values: ReadonlyArray<string>): FilterState {
  const facets = { ...state.facets };
  if (values.length === 0) delete facets[id];
  else facets[id] = [...new Set(values)];
  return { ...state, facets };
}

/** Adds or removes one value. For a single-select facet (`multiple: false`) the value replaces the selection. */
export function toggleFacet(state: FilterState, schema: FilterSchema, id: string, value: string): FilterState {
  const def = schema.facets?.find((f) => f.id === id);
  const cur = state.facets[id] ?? [];
  if (def?.multiple === false) return setFacet(state, id, cur.includes(value) ? [] : [value]);
  return setFacet(state, id, cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value]);
}

/** Sets one range. A value covering the whole span removes the key. */
export function setRange(
  state: FilterState,
  schema: FilterSchema,
  id: string,
  value: readonly [number, number] | null,
): FilterState {
  const def = schema.ranges?.find((r) => r.id === id);
  const ranges = { ...state.ranges };
  if (!value || (def && !isRangeActive(def, value))) delete ranges[id];
  else ranges[id] = [Math.min(value[0], value[1]), Math.max(value[0], value[1])];
  return { ...state, ranges };
}

/** Sets one date filter. A value with no bounds removes the key (a `custom` preset with no days stays so the picker can open). */
export function setDate(state: FilterState, id: string, value: DateFilterValue | null): FilterState {
  const dates = { ...state.dates };
  if (!value || (!isDateActive(value) && value.preset !== 'custom')) delete dates[id];
  else dates[id] = value;
  return { ...state, dates };
}

/** Sets the sort. Choosing the same key flips nothing here; use `cycleSort` for that. */
export function setSort(state: FilterState, sort: SortValue | null): FilterState {
  return { ...state, sort };
}

/** Choosing a key: a new key uses its default direction, the same key flips the direction. */
export function cycleSort(state: FilterState, schema: FilterSchema, key: string): FilterState {
  if (state.sort?.key === key) return { ...state, sort: { key, dir: state.sort.dir === 'asc' ? 'desc' : 'asc' } };
  const def = schema.sorts?.find((s) => s.id === key);
  return { ...state, sort: { key, dir: def?.defaultDir ?? 'asc' } };
}

/** Clears every filter but keeps the sort. */
export function clearFilters(state: FilterState): FilterState {
  return { ...emptyFilterState(), sort: state.sort };
}

/** One active filter, for summaries and removable chips. */
export interface ActiveFilter {
  /** Stable key. */
  key: string;
  /** What kind of filter it is. */
  kind: 'query' | 'facet' | 'range' | 'date';
  /** Id of the facet, range or date definition (empty for the query). */
  id: string;
  /** Option value for facets. */
  value?: string;
  /** Text for a chip. */
  label: string;
}

/** Lists the active filters in display order (text, facets, ranges, dates). The sort is not a filter. */
export function activeFilters(state: FilterState, schema: FilterSchema): ActiveFilter[] {
  const out: ActiveFilter[] = [];
  if (state.query.trim()) out.push({ key: 'query', kind: 'query', id: '', label: `"${state.query.trim()}"` });
  for (const def of schema.facets ?? []) {
    for (const v of state.facets[def.id] ?? []) {
      const opt = def.options.find((o) => o.value === v);
      out.push({ key: `facet:${def.id}:${v}`, kind: 'facet', id: def.id, value: v, label: opt?.label ?? v });
    }
  }
  for (const def of schema.ranges ?? []) {
    const r = state.ranges[def.id];
    if (!isRangeActive(def, r)) continue;
    const f = def.format ?? String;
    out.push({ key: `range:${def.id}`, kind: 'range', id: def.id, label: `${def.label} ${f(r![0])} to ${f(r![1])}` });
  }
  for (const def of schema.dates ?? []) {
    const d = state.dates[def.id];
    if (!d || !isDateActive(d)) continue;
    out.push({ key: `date:${def.id}`, kind: 'date', id: def.id, label: `${def.label} ${describeDates(d)}` });
  }
  return out;
}

/** Number of active filters (each selected option counts once; the sort does not count). */
export function activeCount(state: FilterState, schema: FilterSchema): number {
  return activeFilters(state, schema).length;
}

/** Removes one active filter. */
export function removeFilter(state: FilterState, schema: FilterSchema, f: ActiveFilter): FilterState {
  if (f.kind === 'query') return setQuery(state, '');
  if (f.kind === 'facet')
    return setFacet(
      state,
      f.id,
      (state.facets[f.id] ?? []).filter((v) => v !== f.value),
    );
  if (f.kind === 'range') return setRange(state, schema, f.id, null);
  return setDate(state, f.id, null);
}

/** Short text for a date value: "Today", "Last 7 days", "Last 30 days", or "2026-01-02 to 2026-01-09". */
export function describeDates(v: DateFilterValue): string {
  if (v.preset === 'today') return 'Today';
  if (v.preset === '7d') return 'Last 7 days';
  if (v.preset === '30d') return 'Last 30 days';
  if (v.start && v.end) return v.start === v.end ? v.start : `${v.start} to ${v.end}`;
  if (v.start) return `from ${v.start}`;
  if (v.end) return `until ${v.end}`;
  return '';
}
