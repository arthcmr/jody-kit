import type { ReactNode } from 'react';
import { Segmented, type SegmentedProps, type SegmentedVariant } from './Segmented';

export interface ViewToggleOption<V extends string = string> {
  /** Value passed to `onChange`. */
  value: V;
  /** Accessible name and tooltip, for example "Gallery". */
  label: string;
  /** The icon. */
  icon: ReactNode;
  /** Disables the option. */
  disabled?: boolean;
}

export interface ViewToggleProps<V extends string = string> extends Omit<
  SegmentedProps<V>,
  'options' | 'iconOnly' | 'variant'
> {
  /** Views to switch between. */
  options: ReadonlyArray<ViewToggleOption<V>>;
  /** `ink` is the board switch (`.jd-vt`), `thumb` the Links and Files switch. Defaults to `thumb`. */
  variant?: SegmentedVariant;
}

/** Icon-only segmented control for switching a view (Gallery, Summary, Compact; Board, List). */
export function ViewToggle<V extends string = string>({
  options,
  variant = 'thumb',
  'aria-label': ariaLabel = 'View',
  ...rest
}: ViewToggleProps<V>) {
  return <Segmented<V> {...rest} aria-label={ariaLabel} variant={variant} iconOnly options={options} />;
}
