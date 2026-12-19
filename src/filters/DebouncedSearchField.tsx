import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { useEvent } from '../internal/useEvent';
import { SearchField, type SearchFieldProps } from '../forms';

export interface DebouncedSearchFieldProps extends Omit<SearchFieldProps, 'value' | 'defaultValue' | 'onChange'> {
  /** Committed text. When it changes from outside (a "clear all" button), the field follows. */
  value?: string;
  /** Initial text when uncontrolled. */
  defaultValue?: string;
  /** Called with the text once typing pauses for `delay` ms. Enter, Escape and the clear button call it at once. */
  onChange?: (value: string) => void;
  /** Called on every keystroke with the raw text, before the debounce. */
  onType?: (value: string) => void;
  /** Pause in ms before `onChange` fires (default 250). 0 fires on every keystroke. */
  delay?: number;
}

/**
 * The kit SearchField with a debounced `onChange`. The box always shows what was typed; the committed value follows
 * after a pause. Enter, Escape and the clear button commit immediately, and so does emptying the box.
 */
export const DebouncedSearchField = forwardRef<HTMLInputElement, DebouncedSearchFieldProps>(
  function DebouncedSearchField(
    { value, defaultValue = '', onChange, onType, delay = 250, onSubmit, onClear, variant = 'bordered', ...rest },
    ref,
  ) {
    const [draft, setDraft] = useState(value ?? defaultValue);
    const committed = useRef(value ?? defaultValue);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const emit = useEvent(onChange);

    const cancel = useCallback(() => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    }, []);
    const commit = useCallback(
      (text: string) => {
        cancel();
        if (text === committed.current) return;
        committed.current = text;
        emit(text);
      },
      [cancel, emit],
    );

    // Follow the parent when it changes the committed value (clear all, a reset, a restored view).
    useEffect(() => {
      if (value === undefined || value === committed.current) return;
      cancel();
      committed.current = value;
      setDraft(value);
    }, [value, cancel]);

    useEffect(() => cancel, [cancel]);

    const type = (text: string) => {
      setDraft(text);
      onType?.(text);
      if (text === '' || delay <= 0) {
        commit(text);
        return;
      }
      cancel();
      timer.current = setTimeout(() => commit(text), delay);
    };

    return (
      <SearchField
        ref={ref}
        {...rest}
        variant={variant}
        value={draft}
        onChange={type}
        onSubmit={(text) => {
          commit(text);
          onSubmit?.(text);
        }}
        onClear={() => {
          commit('');
          onClear?.();
        }}
      />
    );
  },
);
