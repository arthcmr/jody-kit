import type { HTMLAttributes } from 'react';
import { cx } from '../internal/cx';
import { FilterChip, type ChipSize } from '../primitives';

export interface FilterChipOption {
  /** Value reported in `value` and `onChange`. */
  value: string;
  /** Visible label. */
  label: string;
  /** Number of matching items, shown after the label. */
  count?: number;
  /** Disables the chip. */
  disabled?: boolean;
}

export interface FilterChipsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** Accessible name of the group (for example "Status"). */
  label: string;
  /** The choices. */
  options: ReadonlyArray<FilterChipOption>;
  /** Selected values. */
  value: ReadonlyArray<string>;
  /** Called with the next selection. */
  onChange: (value: string[]) => void;
  /** Pick several (default true). With false one chip is on at a time and an "All" chip clears the choice. */
  multiple?: boolean;
  /** Chip height: 28 or 34 (default 34). */
  size?: ChipSize;
  /** Disable chips whose count is 0 unless they are selected. */
  disableEmpty?: boolean;
  /** Show the clear button while something is selected (default true for multiple, false for single). */
  showClear?: boolean;
  /** Called by the clear button. Defaults to `onChange([])`. */
  onClear?: () => void;
  /** Visible strings. */
  labels?: { all?: string; clear?: string };
}

/**
 * A row of toggle chips with optional counts and a clear button. Multiple select is the filter row from the brief card;
 * single select adds a leading "All" chip.
 */
export function FilterChips({
  label,
  options,
  value,
  onChange,
  multiple = true,
  size = 34,
  disableEmpty,
  showClear,
  onClear,
  labels,
  className,
  ...rest
}: FilterChipsProps) {
  const L = { all: 'All', clear: 'Clear', ...labels };
  const clear = onClear ?? (() => onChange([]));
  const total = options.reduce((n, o) => n + (o.count ?? 0), 0);
  const hasCounts = options.some((o) => o.count !== undefined);
  const withClear = showClear ?? multiple;
  return (
    <div
      role="group"
      aria-label={label}
      data-jk="filter-chips"
      className={cx('flex flex-wrap items-center gap-1.5', className)}
      {...rest}
    >
      {!multiple && (
        <FilterChip
          size={size}
          selected={value.length === 0}
          count={hasCounts ? total : undefined}
          onSelectedChange={() => onChange([])}
        >
          {L.all}
        </FilterChip>
      )}
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <FilterChip
            key={o.value}
            size={size}
            selected={on}
            count={o.count}
            disabled={o.disabled || (disableEmpty && o.count === 0 && !on)}
            onSelectedChange={() => {
              if (!multiple) onChange(on ? [] : [o.value]);
              else onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value]);
            }}
          >
            {o.label}
          </FilterChip>
        );
      })}
      {withClear && value.length > 0 && (
        <button
          type="button"
          data-jk-part="clear"
          onClick={clear}
          className="focus-ring touch:min-h-[44px] min-h-[28px] rounded-full px-2.5 text-[13px] font-medium text-mute transition-colors hover:text-ink"
        >
          {L.clear}
        </button>
      )}
    </div>
  );
}
