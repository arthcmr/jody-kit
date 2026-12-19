import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cx } from '../../internal/cx';

/** One tab of a card window (a widget merged into another's frame). */
export interface CardFrameTab {
  /** Item id of the tab. */
  id: string;
  /** Tab text. */
  title: string;
  /** Logo or icon, 16 px. */
  icon?: ReactNode;
  /** Hover text of the whole tab. Default is the title. */
  hint?: string;
  /** Trailing mark after the title: a count or a status dot. */
  badge?: ReactNode;
}

export interface CardFrameTabsProps {
  /** The tabs, in order. */
  tabs: ReadonlyArray<CardFrameTab>;
  /** Id of the open tab. */
  value: string;
  /** Called with a tab id on click or arrow key. */
  onChange: (id: string) => void;
  /**
   * Pointer down on a tab, before the click. The board uses it to start dragging the tab out (tabs ops
   * `TAB_DRAG_START`). Call `preventDefault()` on the event to stop the click from opening the tab.
   */
  onTabPointerDown?: (id: string, event: PointerEvent<HTMLButtonElement>) => void;
  /** Accessible name of the strip. Default "Tabs". */
  label?: string;
  /** Extra classes, merged last. */
  className?: string;
}

/**
 * The tab strip that replaces the title when cards share a window (WidgetFrame.jsx:232-251). Click or arrow keys open a
 * tab; dragging a tab out is the board's job through `onTabPointerDown`.
 */
export function CardFrameTabs({
  tabs,
  value,
  onChange,
  onTabPointerDown,
  label = 'Tabs',
  className,
}: CardFrameTabsProps) {
  const list = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === value);
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = tabs.length - 1;
    if (n < 0 || !tabs[n]) return;
    e.preventDefault();
    onChange(tabs[n].id);
    (list.current?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      data-jk-part="tabs"
      onKeyDown={move}
      className={cx('-ml-2 flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden', className)}
    >
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            data-tab={t.id}
            data-jk-interactive=""
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            title={t.hint ?? t.title}
            onPointerDown={onTabPointerDown ? (e) => onTabPointerDown(t.id, e) : undefined}
            onClick={(e) => !e.defaultPrevented && onChange(t.id)}
            className={cx(
              'focus-ring flex h-[34px] min-w-[44px] max-w-[190px] flex-1 basis-0 items-center gap-1.5 rounded-[10px] px-2 text-[13.5px] font-semibold tracking-[-0.01em]',
              on ? 'bg-[color:var(--panel2)] text-ink' : 'text-[color:var(--mute)] hover:text-ink',
            )}
          >
            {t.icon != null && <span className="grid h-[18px] w-[18px] flex-none place-items-center">{t.icon}</span>}
            <span className="truncate">{t.title}</span>
            {t.badge != null && (
              <span data-jk-part="tab-badge" className="grid flex-none place-items-center">
                {t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
