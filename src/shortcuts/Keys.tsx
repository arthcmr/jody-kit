import { cx } from '../internal/cx';
import { hotkeyParts } from './hotkeys';

export interface KeysProps {
  /** Hotkey spec (`n`, `mod+k`, `g d`). */
  keys: string;
  /** Mac symbols; default: detected from the platform. */
  mac?: boolean;
  /** Extra classes for the wrapper. */
  className?: string;
}

/** Renders a hotkey spec as keycaps: one `.kbd` per key, sequences separated by a thin gap. Display only. */
export function Keys({ keys, mac, className }: KeysProps) {
  const steps = hotkeyParts(keys, { mac });
  return (
    <span data-jk="keys" className={cx('jk-keys inline-flex items-center gap-1', className)}>
      {steps.map((parts, i) => (
        <span key={i} className="inline-flex items-center gap-0.5">
          {parts.map((p, j) => (
            <kbd key={j} className="kbd">
              {p}
            </kbd>
          ))}
        </span>
      ))}
    </span>
  );
}
