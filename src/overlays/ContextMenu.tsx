import {
  cloneElement,
  isValidElement,
  useCallback,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cx } from '../internal/cx';
import { useIsPhone } from '../internal/media';
import type { Rect } from '../internal/position';
import { MenuList, type MenuEntry } from './MenuParts';
import { Popover } from './Popover';

/** A point in viewport coordinates. */
export interface MenuPoint {
  x: number;
  y: number;
}

export interface ContextMenuProps {
  /** Data-driven entries. */
  items?: MenuEntry[];
  /** JSX parts, after `items`. */
  menu?: ReactNode;
  /**
   * The element that opens the menu on right-click, Shift+F10 or the ContextMenu key. One element; it receives
   * `onContextMenu` and `onKeyDown`. Omit it and drive the menu with `open` and `point`.
   */
  children?: ReactElement;
  /** Controlled open state. */
  open?: boolean;
  /** Controlled position (viewport coordinates). */
  point?: MenuPoint | null;
  /** Called with every requested change; `point` is where it opens. */
  onOpenChange?: (open: boolean, point?: MenuPoint) => void;
  /** Heading row at the top of the menu (`Sticky note`, `3 selected`). */
  heading?: ReactNode;
  /** Accessible name of the menu (default `Context menu`). */
  'aria-label'?: string;
  /** Denser rows, like the board's right-click menu (default true). */
  dense?: boolean;
  /** Do not open. */
  disabled?: boolean;
  /** Classes for the floating panel. */
  className?: string;
}

/**
 * Menu that opens at a point: right-click on `children`, or Shift+F10 and the ContextMenu key from the keyboard
 * (it then opens at the element's bottom-left). Clamped to the viewport, same entries API as Menu, an action sheet
 * on phones. Escape closes and returns focus to where it was.
 */
export function ContextMenu({
  items,
  menu,
  children,
  open: openProp,
  point: pointProp,
  onOpenChange,
  heading,
  'aria-label': ariaLabel = 'Context menu',
  dense = true,
  disabled,
  className,
}: ContextMenuProps) {
  const [innerOpen, setInnerOpen] = useState(false);
  const [innerPoint, setInnerPoint] = useState<MenuPoint | null>(null);
  const open = openProp ?? innerOpen;
  const point = pointProp ?? innerPoint;
  const phone = useIsPhone();
  const pointRef = useRef(point);
  pointRef.current = point;
  const set = (o: boolean, p?: MenuPoint) => {
    if (openProp === undefined) setInnerOpen(o);
    if (p && pointProp === undefined) setInnerPoint(p);
    onOpenChange?.(o, p);
  };
  const close = () => set(false);
  const anchor = useCallback((): Rect | null => {
    const p = pointRef.current;
    return p ? { left: p.x, top: p.y, right: p.x, bottom: p.y } : null;
  }, []);

  let target: ReactNode = children;
  if (isValidElement<{ onContextMenu?: (e: MouseEvent) => void; onKeyDown?: (e: KeyboardEvent) => void }>(children)) {
    const own = children.props;
    target = cloneElement(children, {
      onContextMenu: (e: MouseEvent) => {
        own.onContextMenu?.(e);
        if (disabled || e.defaultPrevented) return;
        e.preventDefault();
        set(true, { x: e.clientX, y: e.clientY });
      },
      onKeyDown: (e: KeyboardEvent) => {
        own.onKeyDown?.(e);
        if (disabled || e.defaultPrevented) return;
        if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') {
          e.preventDefault();
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          set(true, { x: r.left, y: r.bottom });
        }
      },
    });
  }

  return (
    <>
      {target}
      <Popover
        open={open && !!point}
        onOpenChange={(o) => !o && close()}
        anchor={anchor}
        placement="bottom-start"
        offset={0}
        sheetOnPhone
        title={typeof heading === 'string' ? heading : ariaLabel}
        role="presentation"
        trapFocus={false}
        closeOnScroll
        className={cx('jk-pop-menu', dense && 'jk-ctx', className)}
      >
        <MenuList
          items={heading != null && !phone ? [{ type: 'heading', label: heading }, ...(items ?? [])] : items}
          onCloseAll={close}
          sheet={phone}
          dense={dense}
          aria-label={ariaLabel}
        >
          {menu}
        </MenuList>
      </Popover>
    </>
  );
}
