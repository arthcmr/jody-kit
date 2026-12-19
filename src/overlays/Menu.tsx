import { useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react';
import { Button, type ButtonProps } from '../primitives/Button';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useStableId } from '../internal/id';
import { useIsPhone } from '../internal/media';
import type { Placement } from '../internal/position';
import { GlyphChevronDown } from './_glyphs';
import { MenuList, type MenuEntry } from './MenuParts';
import { Popover } from './Popover';

/** Props to spread on a custom trigger (render-prop `trigger` / `renderTrigger`). */
export interface MenuTriggerProps {
  ref: Ref<HTMLButtonElement>;
  id: string;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
  'aria-haspopup': 'menu';
  'aria-expanded': boolean;
  'aria-controls'?: string;
  /** Current state (not a DOM attribute: do not spread it). */
  open: boolean;
}

export interface MenuProps {
  /** Data-driven entries. */
  items?: MenuEntry[];
  /** JSX parts (MenuItem, MenuCheckboxItem, MenuRadioItem, MenuSeparator, MenuHeading, MenuSub), after `items`. */
  children?: ReactNode;
  /** Text of the default button trigger. For an icon-only trigger pass `buttonProps={{ 'aria-label': ... }}`. */
  label?: ReactNode;
  /** Custom trigger: spread the props (minus `open`) onto one focusable element. */
  trigger?: (props: MenuTriggerProps) => ReactNode;
  /** Older name of `trigger`. */
  renderTrigger?: (props: MenuTriggerProps) => ReactNode;
  /** Controlled open state. */
  open?: boolean;
  /** Initial state when uncontrolled. */
  defaultOpen?: boolean;
  /** Called with every requested change. */
  onOpenChange?: (open: boolean) => void;
  /** Side and alignment (default `bottom-end`). */
  placement?: Placement;
  /** Older API: which trigger edge the menu lines up with. Ignored when `placement` is set. */
  align?: 'start' | 'end' | 'left' | 'right';
  /** Default trigger look: `light` is the bordered button, `dark` the filled one. */
  variant?: 'light' | 'dark';
  /** Default trigger size. */
  size?: 'sm' | 'md' | 'lg';
  /** Chevron after the default trigger's label (default true). */
  chevron?: boolean;
  /** Extra props for the default trigger button. */
  buttonProps?: Omit<ButtonProps, 'children' | 'variant' | 'size' | 'onClick'>;
  /** Denser rows (the right-click look). */
  dense?: boolean;
  /** Action sheet heading on phones (default: the label when it is text). */
  title?: string;
  /** Accessible name of the menu (default: named by the trigger). */
  'aria-label'?: string;
  /** Classes for the default trigger. */
  className?: string;
  /** Classes for the floating panel. */
  menuClassName?: string;
}

/**
 * Dropdown menu on a Popover: portal with fixed positioning, flips near the edges, an action sheet on phones. On the
 * trigger, Enter, Space and ArrowDown open on the first row, ArrowUp on the last. Inside: arrows (wrapping), Home,
 * End, type-ahead, Enter and Space select, Escape closes and returns focus to the trigger, Tab closes.
 */
export function Menu({
  items,
  children,
  label,
  trigger,
  renderTrigger,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  placement,
  align = 'end',
  variant = 'light',
  size = 'md',
  chevron = true,
  buttonProps,
  dense,
  title,
  'aria-label': ariaLabel,
  className,
  menuClassName,
}: MenuProps) {
  const [open, setOpen] = useControllable({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const anchor = useRef<HTMLButtonElement>(null);
  const phone = useIsPhone();
  const triggerId = useStableId(undefined, 'jk-menu-trigger');
  const menuId = useStableId(undefined, 'jk-menu');
  const [startAt, setStartAt] = useState<'first' | 'last'>('first');
  const close = () => setOpen(false);
  const openWith = (at: 'first' | 'last') => {
    setStartAt(at);
    setOpen(true);
  };

  const triggerProps: MenuTriggerProps = {
    ref: anchor,
    id: triggerId,
    onClick: () => (open ? close() : openWith('first')),
    onKeyDown: (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        openWith('first');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        openWith('last');
      }
    },
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': open ? menuId : undefined,
    open,
  };
  const render = trigger ?? renderTrigger;
  const { open: _open, ref: _ref, ...domTrigger } = triggerProps;
  void _open;
  void _ref;
  const resolvedPlacement: Placement =
    placement ?? (align === 'start' || align === 'left' ? 'bottom-start' : 'bottom-end');

  return (
    <>
      {render ? (
        render(triggerProps)
      ) : (
        <Button
          {...buttonProps}
          {...domTrigger}
          ref={anchor}
          variant={variant === 'dark' ? 'ink' : 'secondary'}
          size={size}
          className={cx(buttonProps?.className, className)}
        >
          {label}
          {chevron && <GlyphChevronDown size={14} />}
        </Button>
      )}
      <Popover
        open={open}
        onOpenChange={(o) => !o && close()}
        anchor={anchor}
        placement={resolvedPlacement}
        sheetOnPhone
        title={title ?? (typeof label === 'string' ? label : undefined) ?? ariaLabel ?? 'Menu'}
        role="presentation"
        trapFocus={false}
        closeOnScroll
        className={cx('jk-pop-menu', dense && 'jk-ctx', menuClassName)}
      >
        <MenuList
          id={menuId}
          items={items}
          onCloseAll={close}
          initialFocus={startAt}
          sheet={phone}
          dense={dense}
          returnFocusTo={() => anchor.current}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabel ? undefined : triggerId}
        >
          {children}
        </MenuList>
      </Popover>
    </>
  );
}

/** Alias of Menu. */
export const DropdownMenu = Menu;
/** Props of DropdownMenu (same as Menu). */
export type DropdownMenuProps = MenuProps;
