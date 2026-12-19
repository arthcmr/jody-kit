import { forwardRef } from 'react';
import { Chip, type ChipProps } from './Chip';

export interface FilterChipProps extends Omit<ChipProps, 'selected' | 'onChange'> {
  /** Whether the filter is on. */
  selected: boolean;
  /** Called with the next state when the chip is clicked. */
  onSelectedChange?: (next: boolean) => void;
}

/** A toggle chip for filter rows (All, Email, Calendar). Use several for multi select, or one active at a time for single select. */
export const FilterChip = forwardRef<HTMLElement, FilterChipProps>(function FilterChip(
  { selected, onSelectedChange, onClick, ...rest },
  ref,
) {
  return (
    <Chip
      ref={ref}
      {...rest}
      selected={selected}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) onSelectedChange?.(!selected);
      }}
    />
  );
});
