import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '../internal/cx';

export interface TabItem<V extends string = string> {
  /** Value passed to `onChange`. */
  value: V;
  /** Tab content. */
  label: ReactNode;
  /** Disables the tab. */
  disabled?: boolean;
}

export interface TabsProps<V extends string = string> {
  /** The tabs, in order. */
  tabs: ReadonlyArray<TabItem<V>>;
  /** Selected tab value. */
  value: V;
  /** Called with the new value on click or arrow key (selection follows focus). */
  onChange: (value: V) => void;
  /** `sm` is the compact strip for page headers. */
  size?: 'md' | 'sm';
  /** Accessible name of the tab list. */
  'aria-label'?: string;
  /** Maps a tab value to the id of the panel it controls (sets `aria-controls`). */
  panelId?: (value: V) => string;
  /** Prefix for tab ids (`<prefix>-<value>`), so panels can use `aria-labelledby`. */
  idPrefix?: string;
  /** Extra class on the tab list. */
  className?: string;
}

/** Pill tab strip with tablist and tab roles, arrow, Home and End keys, selection following focus. */
export function Tabs<V extends string = string>({
  tabs,
  value,
  onChange,
  size = 'md',
  className,
  panelId,
  idPrefix,
  ...rest
}: TabsProps<V>) {
  const ref = useRef<HTMLDivElement>(null);
  // Keep the active tab visible when the strip scrolls sideways on narrow screens.
  useEffect(() => {
    const box = ref.current;
    const el = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!box || !el || box.scrollWidth <= box.clientWidth) return;
    if (el.offsetLeft < box.scrollLeft) box.scrollLeft = el.offsetLeft - 8;
    else if (el.offsetLeft + el.offsetWidth > box.scrollLeft + box.clientWidth)
      box.scrollLeft = el.offsetLeft + el.offsetWidth - box.clientWidth + 8;
  }, [value]);

  const enabled = tabs.filter((t) => !t.disabled);
  const current = enabled.find((t) => t.value === value) ?? enabled[0];
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    const i = enabled.findIndex((t) => t.value === (document.activeElement as HTMLElement | null)?.dataset.tab);
    const from = i < 0 ? enabled.findIndex((t) => t === current) : i;
    let next = from;
    if (e.key === 'ArrowRight') next = (from + 1) % enabled.length;
    else if (e.key === 'ArrowLeft') next = (from - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') next = 0;
    else next = enabled.length - 1;
    const t = enabled[next];
    if (!t) return;
    e.preventDefault();
    onChange(t.value);
    ref.current?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(t.value)}"]`)?.focus();
  };

  return (
    <div
      ref={ref}
      role="tablist"
      data-jk="tabs"
      data-size={size}
      aria-label={rest['aria-label']}
      onKeyDown={onKey}
      className={cx('jk-tabs', className)}
    >
      {tabs.map((t) => (
        <button
          key={t.value}
          id={idPrefix ? `${idPrefix}-${t.value}` : undefined}
          data-tab={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          aria-controls={panelId?.(t.value)}
          tabIndex={current?.value === t.value ? 0 : -1}
          disabled={t.disabled}
          onClick={() => onChange(t.value)}
          className="jk-tab focus-ring"
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
