import { useCallback, useRef, useState } from 'react';

export interface ControllableOptions<T> {
  /** Controlled value. When defined, the hook never stores its own state. */
  value?: T;
  /** Initial value when uncontrolled. */
  defaultValue: T;
  /** Called with every requested change, controlled or not. */
  onChange?: (next: T) => void;
}

/**
 * Controlled or uncontrolled state with one API: returns the current value and a setter that updates internal state
 * (when uncontrolled) and always calls `onChange`. Unchanged values do not call `onChange`.
 */
export function useControllable<T>({ value, defaultValue, onChange }: ControllableOptions<T>): [T, (next: T) => void] {
  const [inner, setInner] = useState<T>(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? (value as T) : inner;
  const latest = useRef({ current, onChange, controlled });
  latest.current = { current, onChange, controlled };
  const set = useCallback((next: T) => {
    const l = latest.current;
    if (Object.is(next, l.current)) return;
    if (!l.controlled) setInner(next);
    l.onChange?.(next);
  }, []);
  return [current, set];
}
