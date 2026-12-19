import { useEffect, useRef, type ComponentType, type CSSProperties, type KeyboardEvent } from 'react';
import { cx } from '../internal/cx';

/** One entry of a grid menu. */
export interface GridMenuItem {
  /** Visible text. */
  label: string;
  /** Lucide-style icon component, drawn at 14px. */
  Icon?: ComponentType<{ size?: number | string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  /** Drawn bold (the column's current type). */
  on?: boolean;
  /** Hover turns red. */
  danger?: boolean;
  /** Greyed out and skipped. */
  disabled?: boolean;
  /** Runs on choose; the menu closes after. */
  run: () => void;
}

/** Props for GridMenu. */
export interface GridMenuProps {
  /** Items; "-" draws a separator. */
  items: readonly (GridMenuItem | '-')[];
  /** Called on choose, Escape, Tab or a pointer press outside. `restore` is true when focus should go back. */
  onClose: (restore: boolean) => void;
  /** Position inside the grid's frame. */
  style?: CSSProperties;
  /** Accessible name. */
  label: string;
}

/**
 * The grid's own small popup menu (Grid.jsx `Menu`): exact jody-app classes, absolutely positioned in the grid frame.
 * Arrow keys, Home and End move between items; Escape closes.
 */
export function GridMenu({ items, onClose, style, label }: GridMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const off = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (!el?.closest?.('[data-grid-menu]')) close.current(false);
    };
    window.addEventListener('pointerdown', off, true);
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus({ preventScroll: true });
    return () => window.removeEventListener('pointerdown', off, true);
  }, []);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const all = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => (e.preventDefault(), all[(i + all.length) % all.length]?.focus({ preventScroll: true }));
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(all.length - 1);
    else if (e.key === 'Escape') (e.preventDefault(), close.current(true));
    else if (e.key === 'Tab') (e.preventDefault(), close.current(true));
  };
  return (
    <div
      ref={ref}
      data-grid-menu
      data-jk-part="menu"
      className="absolute z-50 w-[200px] rounded-xl border border-[color:var(--pline)] bg-[color:var(--panel)] p-1 shadow-pop"
      style={style}
      role="menu"
      aria-label={label}
      onKeyDown={onKey}
    >
      {items.map((m, i) =>
        m === '-' ? (
          <hr key={i} className="my-1 border-[color:var(--pline)]" />
        ) : (
          <button
            key={i}
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={m.disabled}
            onClick={() => (m.run(), close.current(true))}
            className={cx(
              'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] outline-none hover:bg-[color:var(--panel2)] focus-visible:bg-[color:var(--panel2)] disabled:opacity-40',
              m.on ? 'font-semibold text-ink' : 'text-ink-2',
              m.danger && 'hover:text-loss focus-visible:text-loss',
            )}
          >
            {m.Icon && <m.Icon size={14} aria-hidden />}
            {m.label}
          </button>
        ),
      )}
    </div>
  );
}
