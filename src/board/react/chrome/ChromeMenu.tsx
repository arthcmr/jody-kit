// The board's own menu panel: the look of the kit's ContextMenu (jk-pop jk-ctx, dense jk-menu-item rows, jody-app
// focus/ContextMenu.jsx) drawn inside the board root, so board/react needs nothing from the overlays layer. Keyboard:
// arrows wrap, Home and End jump, letters jump to the next row starting with them, Enter and Space run a row, Escape
// and Tab close. Keys are handled natively and stopped there, so the board's keymap never sees them.
import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { MenuEntry, Point } from '../../core/types';
import { cx } from '../../../internal/cx';
import { useMergedRefs } from '../../../internal/mergeRefs';
import { useStopPress } from './isolate';
import { withDividers } from './entries';

export type MenuCloseReason = 'select' | 'escape' | 'tab' | 'outside';

export interface ChromeMenuProps {
  entries: readonly MenuEntry[];
  /** Heading row (the item's kind, or "3 selected"). */
  heading?: ReactNode;
  /** Accessible name. */
  label: string;
  /** Where the menu opens, px relative to the positioned parent. It is kept inside `bounds`. */
  at: Point;
  /** Size of the area to stay inside (the board viewport). */
  bounds: { w: number; h: number };
  /** Open above `at` instead of below it when there is no room below (anchored menus). */
  flipFrom?: number;
  onClose(reason: MenuCloseReason): void;
  /** Focus the first row on open (default true). */
  autoFocus?: boolean;
  className?: string;
  style?: CSSProperties;
}

const ROWS = '[role^="menuitem"]:not([aria-disabled="true"])';
const MARGIN = 8;

export const ChromeMenu = forwardRef<HTMLDivElement, ChromeMenuProps>(function ChromeMenu(
  { entries, heading, label, at, bounds, flipFrom, onClose, autoFocus = true, className, style },
  ref,
) {
  const own = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(own, ref);
  const [pos, setPos] = useState<Point>(at);
  const close = useRef(onClose);
  close.current = onClose;
  useStopPress(own);

  // keep it inside the board
  useLayoutEffect(() => {
    const el = own.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let y = at.y;
    if (flipFrom !== undefined && y + h > bounds.h - MARGIN) y = flipFrom - h;
    setPos({
      x: Math.max(MARGIN, Math.min(at.x, bounds.w - w - MARGIN)),
      y: Math.max(MARGIN, Math.min(y, bounds.h - h - MARGIN)),
    });
  }, [at.x, at.y, bounds.w, bounds.h, flipFrom, entries.length]);

  useEffect(() => {
    if (!autoFocus) return;
    own.current?.querySelector<HTMLElement>(ROWS)?.focus({ preventScroll: true });
  }, [autoFocus]);

  // keys (native, stopped) and outside presses
  useEffect(() => {
    const el = own.current;
    if (!el) return;
    let typed = '';
    let typedT: ReturnType<typeof setTimeout> | null = null;
    const rows = () => [...el.querySelectorAll<HTMLElement>(ROWS)];
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      const f = rows();
      const i = f.indexOf(document.activeElement as HTMLElement);
      const go = (n: number) => {
        e.preventDefault();
        f[(n + f.length) % f.length]?.focus({ preventScroll: true });
      };
      switch (e.key) {
        case 'ArrowDown':
          return go(i + 1);
        case 'ArrowUp':
          return go(i < 0 ? -1 : i - 1);
        case 'Home':
          return go(0);
        case 'End':
          return go(f.length - 1);
        case 'Escape':
          e.preventDefault();
          return close.current('escape');
        case 'Tab':
          e.preventDefault();
          return close.current('tab');
      }
      if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (typedT) clearTimeout(typedT);
        typed += e.key.toLowerCase();
        typedT = setTimeout(() => (typed = ''), 600);
        const names = f.map((r) => (r.dataset.text ?? r.textContent ?? '').trim().toLowerCase());
        // a new letter looks from the next row; a longer prefix narrows from the current one
        const from = typed.length > 1 ? Math.max(i, 0) : i + 1;
        for (let k = 0; k < f.length; k++) {
          const idx = (from + k) % f.length;
          if (names[idx]!.startsWith(typed)) {
            e.preventDefault();
            f[idx]!.focus({ preventScroll: true });
            break;
          }
        }
      }
    };
    const outside = (e: Event) => {
      if (!(e.target instanceof Node) || !el.contains(e.target)) close.current('outside');
    };
    el.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('blur', outside);
    return () => {
      if (typedT) clearTimeout(typedT);
      el.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('blur', outside);
    };
  }, []);

  return (
    <div
      ref={merged}
      role="menu"
      aria-label={label}
      aria-orientation="vertical"
      tabIndex={-1}
      data-jk="board-menu"
      className={cx('jk-pop jk-ctx jk-pop-in jk-board-menu', className)}
      style={{ position: 'absolute', left: pos.x, top: pos.y, ...style }}
    >
      {heading != null && heading !== '' && (
        <div role="presentation" data-jk-part="heading" className="jk-menu-heading">
          {heading}
        </div>
      )}
      <div role="presentation" className="jk-menu-dense">
        {withDividers(entries).map((e, i) =>
          e ? (
            <button
              key={e.id}
              type="button"
              role={e.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'}
              aria-checked={e.checked !== undefined ? e.checked : undefined}
              aria-disabled={e.disabled || undefined}
              tabIndex={-1}
              data-id={e.id}
              data-text={e.label}
              data-danger={e.danger ? '' : undefined}
              className="jk-menu-item focus-visible:outline-none"
              onClick={() => {
                if (e.disabled) return;
                close.current('select');
                e.run();
              }}
            >
              <span className="min-w-0 flex-1 truncate">{e.label}</span>
              {e.shortcut && (
                <kbd aria-hidden="true" className="jk-menu-kbd">
                  {e.shortcut}
                </kbd>
              )}
            </button>
          ) : (
            <div key={`d${i}`} role="separator" className="jk-menu-sep" />
          ),
        )}
      </div>
    </div>
  );
});
