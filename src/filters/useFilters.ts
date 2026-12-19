import { useCallback, useMemo, useRef } from 'react';
import { useControllable } from '../internal/controllable';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';
import {
  activeFilters,
  applyFilters,
  clearFilters,
  cycleSort,
  emptyFilterState,
  facetCounts,
  removeFilter,
  setDate as setDateState,
  setFacet as setFacetState,
  setQuery as setQueryState,
  setRange as setRangeState,
  setSort as setSortState,
  toggleFacet as toggleFacetState,
  type ActiveFilter,
  type DateFilterValue,
  type FilterSchema,
  type FilterState,
  type SortValue,
} from './model';

export interface UseFiltersOptions<T> {
  /** What can be filtered and how to read an item. Keep it stable (module constant or `useMemo`). */
  schema: FilterSchema<T>;
  /** Controlled state. Pass it with `onChange` and the hook stores nothing. */
  value?: FilterState;
  /** Initial state when uncontrolled. */
  defaultValue?: Partial<FilterState>;
  /** Called with the next state on every change, controlled or not. */
  onChange?: (next: FilterState) => void;
}

export interface UseFiltersResult<T> {
  /** The schema that was passed in. */
  schema: FilterSchema<T>;
  /** Current state. */
  state: FilterState;
  /** Replaces the whole state, or computes the next one from the latest. */
  set: (next: FilterState | ((prev: FilterState) => FilterState)) => void;
  /** Sets the search text. */
  setQuery: (query: string) => void;
  /** Replaces one facet's selection. */
  setFacet: (id: string, values: ReadonlyArray<string>) => void;
  /** Adds or removes one facet value (replaces for single-select facets). */
  toggleFacet: (id: string, value: string) => void;
  /** Sets one numeric range; null or the full span clears it. */
  setRange: (id: string, value: readonly [number, number] | null) => void;
  /** Sets one date filter; null clears it. */
  setDate: (id: string, value: DateFilterValue | null) => void;
  /** Sets the sort. */
  setSort: (sort: SortValue | null) => void;
  /** Chooses a sort key: a new key starts at its default direction, the same key flips. */
  toggleSort: (key: string) => void;
  /** Clears every filter, keeping the sort. */
  clear: () => void;
  /** Removes one active filter (a chip's close button). */
  remove: (filter: ActiveFilter) => void;
  /** Active filters in display order. */
  active: ActiveFilter[];
  /** Number of active filters. */
  activeCount: number;
  /** Filters and sorts `items`. */
  apply: <I extends T>(items: ReadonlyArray<I>) => I[];
  /** Option counts of one facet for `items`, against all other filters. */
  counts: (items: ReadonlyArray<T>, facetId: string) => Record<string, number>;
}

/** Builds a full state from a partial one. */
export function normalizeFilterState(partial?: Partial<FilterState>): FilterState {
  return { ...emptyFilterState(), ...partial };
}

/**
 * Filter state with the transitions from `model.ts` bound to it. Controlled (`value` and `onChange`) or uncontrolled
 * (`defaultValue`). Several calls in one event compose, because each starts from the latest state.
 */
export function useFilters<T>({ schema, value, defaultValue, onChange }: UseFiltersOptions<T>): UseFiltersResult<T> {
  const [state, setState] = useControllable<FilterState>({
    value,
    defaultValue: normalizeFilterState(defaultValue),
    onChange,
  });
  const latest = useRef(state);
  const schemaRef = useRef(schema);
  useIsomorphicLayoutEffect(() => {
    latest.current = state;
    schemaRef.current = schema;
  });

  const set = useCallback(
    (next: FilterState | ((prev: FilterState) => FilterState)) => {
      const resolved = typeof next === 'function' ? next(latest.current) : next;
      latest.current = resolved;
      setState(resolved);
    },
    [setState],
  );

  return useMemo<UseFiltersResult<T>>(() => {
    const act = (fn: (s: FilterState, schema: FilterSchema<T>) => FilterState) => set((s) => fn(s, schemaRef.current));
    const active = activeFilters(state, schema);
    return {
      schema,
      state,
      set,
      setQuery: (q) => act((s) => setQueryState(s, q)),
      setFacet: (id, v) => act((s) => setFacetState(s, id, v)),
      toggleFacet: (id, v) => act((s, sc) => toggleFacetState(s, sc, id, v)),
      setRange: (id, v) => act((s, sc) => setRangeState(s, sc, id, v)),
      setDate: (id, v) => act((s) => setDateState(s, id, v)),
      setSort: (sort) => act((s) => setSortState(s, sort)),
      toggleSort: (key) => act((s, sc) => cycleSort(s, sc, key)),
      clear: () => act((s) => clearFilters(s)),
      remove: (f) => act((s, sc) => removeFilter(s, sc, f)),
      active,
      activeCount: active.length,
      apply: (items) => applyFilters(items, state, schema),
      counts: (items, id) => facetCounts(items, state, schema, id),
    };
  }, [state, schema, set]);
}
