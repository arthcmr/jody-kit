import type { MouseEvent } from 'react';
import { cx } from '../internal/cx';

export interface ToggleProps {
  /** Whether the switch is on. */
  checked: boolean;
  /** Called with the next value. */
  onChange: (next: boolean) => void;
  /** Accessible name. Required: a switch has no visible text. */
  label: string;
  /** `md` (default) or `sm`. */
  size?: 'sm' | 'md';
  /** Disables the switch. */
  disabled?: boolean;
  /** Extra classes, merged last. */
  className?: string;
}

/** Switch. Same contract as the alvo Toggle; the click does not propagate. Also exported as `Switch`. */
export function Toggle({ checked, onChange, label, className, size = 'md', disabled }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      data-jk="toggle"
      data-size={size}
      aria-checked={!!checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={cx('jk-toggle tap focus-ring', className)}
    >
      <span data-jk-part="knob" className="jk-toggle-knob" />
    </button>
  );
}

/** Alias of `Toggle`. */
export const Switch = Toggle;
export type SwitchProps = ToggleProps;
