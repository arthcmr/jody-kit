import { useState, type ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { cx } from '../internal/cx';
import { useIsPhone } from '../internal/media';
import { BottomSheet } from '../overlays';
import { Button, Chip, Count } from '../primitives';
import { DateRangePicker } from './DateRangePicker';
import { DebouncedSearchField } from './DebouncedSearchField';
import { FilterChips } from './FilterChips';
import {
  activeFilters,
  clearFilters,
  removeFilter,
  setDate,
  setFacet,
  setQuery,
  setRange,
  setSort,
  type FilterSchema,
  type FilterState,
} from './model';
import { RangeSlider } from './RangeSlider';
import { SortMenu } from './SortMenu';

export interface FilterBarLabels {
  /** Name of the search box (default "Search"). */
  search?: string;
  /** Text of the clear-all button (default "Clear all"). */
  clearAll?: string;
  /** Text of the phone button that opens the sheet (default "Filters"). */
  filters?: string;
  /** Title of the phone sheet (default "Filters"). */
  sheetTitle?: string;
  /** Primary button of the phone sheet; `{n}` is the result count (default "Show {n} results", "Done" when unknown). */
  show?: string;
  /** Accessible name of the whole bar (default "Filters"). */
  bar?: string;
  /** Remove button of a summary chip; `{label}` is the chip text (default "Remove {label}"). */
  remove?: string;
  /** Result count text; `{n}` is the number (default "{n} results"). */
  results?: string;
}

export interface FilterBarProps<T = any> {
  /** What can be filtered. Keep it stable. */
  schema: FilterSchema<T>;
  /** Current state (controlled). Pair it with `useFilters`. */
  state: FilterState;
  /** Called with the next state. */
  onChange: (next: FilterState) => void;
  /** Items per option for each facet: `{ [facetId]: { [value]: n } }`, usually from `facetCounts`. */
  counts?: Record<string, Record<string, number>>;
  /** Number of items that pass the filters. Shown as a live count and in the phone sheet button. */
  resultCount?: number;
  /**
   * `auto` (default): inline above 640 px, wrapping as the width shrinks, and a bottom sheet on phones. `inline` and
   * `sheet` force one of the two.
   */
  layout?: 'auto' | 'inline' | 'sheet';
  /** Pause in ms before the search text is committed (default 250). */
  searchDelay?: number;
  /** Today for date presets, injectable for tests and stories. */
  today?: string;
  /** Extra controls at the end of the first row (a view toggle, an export button). */
  actions?: ReactNode;
  /** Visible strings. */
  labels?: FilterBarLabels;
  /** Classes for the wrapper. */
  className?: string;
}

const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));

/**
 * Search, sort, facet chips, range sliders and date presets driven by one `FilterState`. Inline on tablet and desktop
 * (rows wrap as the width shrinks); on phones the search box stays and everything else moves into a bottom sheet behind
 * a "Filters" button, with the active filters shown as removable chips.
 */
export function FilterBar<T = any>({
  schema,
  state,
  onChange,
  counts,
  resultCount,
  layout = 'auto',
  searchDelay,
  today,
  actions,
  labels,
  className,
}: FilterBarProps<T>) {
  const L = {
    search: 'Search',
    clearAll: 'Clear all',
    filters: 'Filters',
    sheetTitle: 'Filters',
    show: 'Show {n} results',
    bar: 'Filters',
    remove: 'Remove {label}',
    results: '{n} results',
    ...labels,
  };
  const phone = useIsPhone();
  const sheet = layout === 'sheet' || (layout === 'auto' && phone);
  const [open, setOpen] = useState(false);
  const active = activeFilters(state, schema);
  const hasControls = !!(schema.facets?.length || schema.ranges?.length || schema.dates?.length);

  const controls = (size: 28 | 34) => (
    <>
      {schema.facets?.map((def) => (
        <div key={def.id} data-jk-part="facet" className="flex min-w-0 flex-col gap-1.5">
          <span className="text-[12px] font-medium text-mute">{def.label}</span>
          <FilterChips
            label={def.label}
            size={size}
            multiple={def.multiple !== false}
            showClear={false}
            options={def.options.map((o) => ({ value: o.value, label: o.label, count: counts?.[def.id]?.[o.value] }))}
            value={state.facets[def.id] ?? []}
            onChange={(v) => onChange(setFacet(state, def.id, v))}
          />
        </div>
      ))}
      {schema.ranges?.map((def) => (
        <RangeSlider
          key={def.id}
          dual
          label={def.label}
          min={def.min}
          max={def.max}
          step={def.step}
          format={def.format}
          value={state.ranges[def.id] ?? [def.min, def.max]}
          onChange={(v) => onChange(setRange(state, schema, def.id, v))}
          className="w-full min-w-[220px] max-w-[320px] flex-1"
        />
      ))}
      {schema.dates?.map((def) => (
        <div key={def.id} data-jk-part="date" className="flex min-w-0 flex-col gap-1.5">
          <span className="text-[12px] font-medium text-mute">{def.label}</span>
          <DateRangePicker
            label={def.label}
            size={size}
            presets={def.presets}
            today={today}
            value={state.dates[def.id] ?? null}
            onChange={(v) => onChange(setDate(state, def.id, v))}
          />
        </div>
      ))}
    </>
  );

  const clearAll = active.length > 0 && (
    <Button variant="ghost" size="sm" onClick={() => onChange(clearFilters(state))}>
      {L.clearAll}
    </Button>
  );
  const count = resultCount !== undefined && (
    <output aria-live="polite" data-jk-part="results" className="ml-auto text-[13px] tabular-nums text-mute">
      {fill(L.results, { n: resultCount })}
    </output>
  );
  const sortMenu = schema.sorts?.length ? (
    <SortMenu options={schema.sorts} value={state.sort} onChange={(s) => onChange(setSort(state, s))} />
  ) : null;

  return (
    <div
      role="search"
      aria-label={L.bar}
      data-jk="filter-bar"
      data-layout={sheet ? 'sheet' : 'inline'}
      className={cx('flex flex-col gap-3', className)}
    >
      <div className="flex flex-wrap items-center gap-2">
        {schema.search && (
          <DebouncedSearchField
            label={L.search}
            delay={searchDelay}
            value={state.query}
            onChange={(q) => onChange(setQuery(state, q))}
            className={sheet ? 'min-w-0 flex-1' : 'min-w-[200px] max-w-[340px] flex-1'}
          />
        )}
        {sheet && hasControls && (
          <Button
            variant="secondary"
            icon={<SlidersHorizontal size={14} aria-hidden="true" />}
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
          >
            {L.filters}
            {active.length > 0 && <Count aria-label={`${active.length} active`}>{active.length}</Count>}
          </Button>
        )}
        {sortMenu}
        {!sheet && clearAll}
        {actions}
        {!sheet && count}
      </div>

      {!sheet && hasControls && <div className="flex flex-wrap items-end gap-x-5 gap-y-3">{controls(34)}</div>}

      {sheet && active.length > 0 && (
        <div data-jk-part="summary" className="flex flex-wrap items-center gap-1.5">
          {active.map((f) => (
            <Chip
              key={f.key}
              size={28}
              selected
              removeLabel={fill(L.remove, { label: f.label })}
              onRemove={() => onChange(removeFilter(state, schema, f))}
              onClick={() => setOpen(true)}
            >
              {f.label}
            </Chip>
          ))}
        </div>
      )}
      {sheet && count && <div className="flex">{count}</div>}

      {sheet && (
        <BottomSheet
          open={open}
          onClose={() => setOpen(false)}
          title={L.sheetTitle}
          maxHeight="85dvh"
          bodyClassName="px-4 pb-2"
          footer={
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <Button variant="ghost" disabled={active.length === 0} onClick={() => onChange(clearFilters(state))}>
                {L.clearAll}
              </Button>
              <Button variant="ink" onClick={() => setOpen(false)}>
                {resultCount === undefined ? 'Done' : fill(L.show, { n: resultCount })}
              </Button>
            </div>
          }
        >
          <div className="flex flex-col gap-5 py-2">{controls(34)}</div>
        </BottomSheet>
      )}
    </div>
  );
}
