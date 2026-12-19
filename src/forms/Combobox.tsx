import { forwardRef, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { IconCheck, IconChevronDown, IconX } from '../icons';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useStableId } from '../internal/id';
import { useMergedRefs } from '../internal/mergeRefs';
import { useEvent } from '../internal/useEvent';
import { Popover } from '../overlays';
import { Spinner } from '../primitives';
import { useControlProps } from './fieldContext';

/** One choice in a Combobox. */
export interface ComboboxOption {
  /** Stable value, returned by `onChange`. */
  value: string;
  /** Text shown in the list and in the field once chosen. */
  label: string;
  /** Muted second line. */
  description?: ReactNode;
  /** Leading glyph. */
  icon?: ReactNode;
  /** Cannot be chosen. */
  disabled?: boolean;
}

/** Visible strings of a Combobox. */
export interface ComboboxLabels {
  /** Shown when nothing matches. */
  empty?: string;
  /** Shown while an async search runs. */
  loading?: string;
  /** Shown when `onSearch` rejects. */
  error?: string;
  /** Label of the clear button. */
  clear?: string;
}

export interface ComboboxProps {
  /** Choices. With `onSearch` these are shown until the first result arrives. */
  options?: ComboboxOption[];
  /** Controlled value (an option `value`, or null for none). */
  value?: string | null;
  /** Initial value when uncontrolled. */
  defaultValue?: string | null;
  /** Called with the chosen value and its option, or `null, null` when cleared. */
  onChange?: (value: string | null, option: ComboboxOption | null) => void;
  /** Async lookup. Receives the typed text and an AbortSignal that fires when a newer query starts or the list closes. */
  onSearch?: (query: string, signal: AbortSignal) => Promise<ComboboxOption[]>;
  /** Wait after typing before `onSearch` runs, in ms (default 200). */
  debounceMs?: number;
  /** Local filter used when `onSearch` is not given. Default: case-insensitive "contains" on the label. */
  filter?: (option: ComboboxOption, query: string) => boolean;
  /** Accessible name when there is no surrounding Field label. */
  label?: string;
  /** Placeholder text. */
  placeholder?: string;
  /** Shows a clear button while a value is chosen. */
  clearable?: boolean;
  /** Disables the field. */
  disabled?: boolean;
  /** Marks the field invalid. */
  'aria-invalid'?: boolean;
  /** Id of the input (a surrounding Field supplies it). */
  id?: string;
  /** Submitted form field name; the value goes in a hidden input. */
  name?: string;
  /** Classes for the wrapper. */
  className?: string;
  /** Visible strings. */
  labels?: ComboboxLabels;
}

const defaultFilter = (o: ComboboxOption, q: string) => o.label.toLowerCase().includes(q.trim().toLowerCase());

/**
 * Searchable listbox following the ARIA 1.2 combobox pattern (editable, list autocomplete): the input keeps focus,
 * Arrow keys move the active option, Enter chooses, Escape closes and reverts, Tab leaves. Filters `options` locally,
 * or calls `onSearch(query, signal)` (debounced, aborted when superseded) for remote results.
 */
export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(props, ref) {
  const {
    options = [],
    value: valueProp,
    defaultValue = null,
    onChange,
    onSearch,
    debounceMs = 200,
    filter = defaultFilter,
    label,
    placeholder,
    clearable,
    disabled: disabledProp,
    name,
    className,
    labels,
  } = props;
  const L = { empty: 'No results', loading: 'Searching', error: 'Could not load results', clear: 'Clear', ...labels };
  const c = useControlProps({ id: props.id, 'aria-invalid': props['aria-invalid'], disabled: disabledProp });
  const id = useStableId(c.id, 'jk-cb');
  const listId = `${id}-list`;
  const [value, setValue] = useControllable<string | null>({ value: valueProp, defaultValue, onChange: undefined });
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const [results, setResults] = useState<ComboboxOption[] | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const known = useRef(new Map<string, ComboboxOption>());
  const wrap = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const merged = useMergedRefs<HTMLInputElement>(ref, input);
  const search = useEvent(onSearch);
  const remote = !!onSearch;

  for (const o of options) known.current.set(o.value, o);
  if (results) for (const o of results) known.current.set(o.value, o);
  const selected = value != null ? (known.current.get(value) ?? null) : null;

  const visible = useMemo(() => {
    if (remote) return results ?? options;
    const q = query ?? '';
    return q.trim() ? options.filter((o) => filter(o, q)) : options;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remote, results, options, query]);

  useEffect(() => {
    if (!remote || !open) return;
    const q = query ?? '';
    const ctrl = new AbortController();
    setStatus('loading');
    const t = setTimeout(
      async () => {
        try {
          const r = await search?.(q, ctrl.signal);
          if (ctrl.signal.aborted) return;
          setResults(r ?? []);
          setStatus('idle');
        } catch {
          if (!ctrl.signal.aborted) setStatus('error');
        }
      },
      q ? debounceMs : 0,
    );
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [remote, open, query, debounceMs, search]);

  const enabled = (i: number) => i >= 0 && i < visible.length && !visible[i]!.disabled;
  const firstEnabled = () => visible.findIndex((o) => !o.disabled);
  const step = (from: number, dir: 1 | -1, by = 1) => {
    if (!visible.some((o) => !o.disabled)) return -1;
    let i = from;
    let left = by;
    for (let n = 0; n < visible.length * (by + 1) && left > 0; n++) {
      i = (i + dir + visible.length) % visible.length;
      if (!visible[i]!.disabled) left--;
    }
    return i;
  };
  const activeIdx = enabled(active) ? active : -1;

  useEffect(() => {
    if (open && activeIdx >= 0)
      document.getElementById(`${id}-opt-${activeIdx}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, activeIdx, id]);

  const openList = (at?: 'selected' | 'first' | 'last') => {
    if (c.disabled) return;
    setOpen(true);
    if (at === 'last') setActive(visible.length - 1);
    else if (at) {
      const s = visible.findIndex((o) => o.value === value);
      setActive(at === 'selected' && s >= 0 ? s : firstEnabled());
    }
  };
  const closeList = () => {
    setOpen(false);
    setQuery(null);
    setActive(-1);
  };
  const choose = (o: ComboboxOption | null) => {
    if (o?.disabled) return;
    if (o) known.current.set(o.value, o);
    setValue(o ? o.value : null);
    onChange?.(o ? o.value : null, o);
    closeList();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) openList(e.altKey ? undefined : 'selected');
        else if (!e.altKey) setActive(step(activeIdx, 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) openList('last');
        else setActive(step(activeIdx < 0 ? 0 : activeIdx, -1));
        break;
      case 'PageDown':
      case 'PageUp':
        if (open) {
          e.preventDefault();
          setActive(step(activeIdx, e.key === 'PageDown' ? 1 : -1, 5));
        }
        break;
      case 'Enter':
        if (open && activeIdx >= 0) {
          e.preventDefault();
          choose(visible[activeIdx]!);
        } else if (open) closeList();
        break;
      case 'Escape':
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          closeList();
        } else if (query) setQuery(null);
        break;
      case 'Tab':
        if (open) closeList();
        break;
    }
  };

  const text = query ?? selected?.label ?? '';
  const showClear = clearable && value != null && !c.disabled;
  const body =
    status === 'error' ? (
      <div role="status" className="px-3 py-2 text-[13px] text-loss">
        {L.error}
      </div>
    ) : visible.length === 0 ? (
      <div role="status" className="px-3 py-2 text-[13px] text-ink-3">
        {status === 'loading' ? L.loading : L.empty}
      </div>
    ) : (
      <ul
        role="listbox"
        id={listId}
        aria-label={label}
        aria-busy={status === 'loading' || undefined}
        className="m-0 list-none p-1"
      >
        {visible.map((o, i) => (
          <li
            key={o.value}
            id={`${id}-opt-${i}`}
            role="option"
            aria-selected={o.value === value}
            aria-disabled={o.disabled || undefined}
            data-active={i === activeIdx || undefined}
            onMouseDown={(e) => e.preventDefault()}
            onMouseMove={() => !o.disabled && i !== active && setActive(i)}
            onClick={() => choose(o)}
            className={cx(
              'flex min-h-9 cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-[14px] text-ink touch:min-h-11',
              i === activeIdx && 'bg-panel2',
              o.disabled && 'cursor-not-allowed opacity-40',
            )}
          >
            {o.icon && <span className="flex-none text-ink-2">{o.icon}</span>}
            <span className="min-w-0 flex-1">
              <span className="block truncate">{o.label}</span>
              {o.description && <span className="block truncate text-[12.5px] text-ink-3">{o.description}</span>}
            </span>
            {o.value === value && <IconCheck size={14} className="flex-none text-acc" />}
          </li>
        ))}
      </ul>
    );

  return (
    <div ref={wrap} data-jk="combobox" className={cx('relative', className)}>
      <input
        ref={merged}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-expanded={open}
        aria-controls={open && visible.length ? listId : undefined}
        aria-haspopup="listbox"
        aria-autocomplete="list"
        aria-activedescendant={open && activeIdx >= 0 ? `${id}-opt-${activeIdx}` : undefined}
        aria-label={label}
        aria-describedby={c['aria-describedby']}
        aria-invalid={c['aria-invalid']}
        required={c.required}
        disabled={c.disabled}
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onClick={() => !open && openList('selected')}
        onBlur={closeList}
        onKeyDown={onKeyDown}
        className={cx('jk-input ui-input h-9 w-full touch:h-10', showClear ? 'pr-14' : 'pr-9')}
      />
      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center gap-1 text-ink-3">
        {status === 'loading' && open && <Spinner />}
        {showClear && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={L.clear}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              choose(null);
              input.current?.focus();
            }}
            className="pointer-events-auto grid h-6 w-6 place-items-center rounded-full hover:bg-panel2 hover:text-ink"
          >
            <IconX size={14} />
          </button>
        )}
        <IconChevronDown size={14} />
      </span>
      {name && <input type="hidden" name={name} value={value ?? ''} />}
      <Popover
        open={open}
        onOpenChange={(o) => !o && closeList()}
        anchor={wrap}
        role="presentation"
        trapFocus={false}
        initialFocus={false}
        matchWidth
        variant="plain"
        className="max-h-[280px]"
      >
        {body}
      </Popover>
    </div>
  );
});
