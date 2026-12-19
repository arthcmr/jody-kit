// Menu building blocks shared by Menu, ContextMenu and submenus: the keyboard-driven list (role=menu) and its rows.
// Navigation reads the DOM (enabled [role^=menuitem] children), so data-driven entries and JSX parts mix freely.
import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { useStableId } from '../internal/id';
import { GlyphCheck, GlyphChevronRight, GlyphDot } from './_glyphs';
import { Popover } from './Popover';

// ---- data API ----------------------------------------------------------------------------------------------------

interface MenuEntryBase {
  /** Stable key (default: the index). */
  id?: string;
  /** Row text. */
  label: ReactNode;
  /** Leading icon. */
  icon?: ReactNode;
  /** Shortcut hint at the right (hidden in the phone action sheet). */
  kbd?: ReactNode;
  /** Disabled rows are skipped by the keyboard. */
  disabled?: boolean;
  /** Type-ahead text when `label` is not a plain string. */
  text?: string;
}

/** A plain action row. */
export interface MenuActionEntry extends MenuEntryBase {
  type?: 'item';
  /** Destructive action: loss color. */
  danger?: boolean;
  /** Runs on selection, after the menu closed. */
  onSelect?: () => void;
  /** Older name of `onSelect`. */
  onClick?: () => void;
  /** Keep the menu open after selection. */
  keepOpen?: boolean;
  /** Nested entries: the row opens a submenu. */
  items?: MenuEntry[];
}

/** A row with a check mark (role menuitemcheckbox). Stays open on toggle. */
export interface MenuCheckboxEntry extends MenuEntryBase {
  type: 'checkbox';
  checked: boolean;
  /** Called with the new value. */
  onCheckedChange?: (checked: boolean) => void;
  /** Close the menu after toggling (default false). */
  closeOnSelect?: boolean;
}

/** One option of a radio set (role menuitemradio). */
export interface MenuRadioEntry extends MenuEntryBase {
  type: 'radio';
  checked: boolean;
  /** Called when picked. */
  onSelect?: () => void;
  /** Keep the menu open after picking (default false). */
  keepOpen?: boolean;
}

/** A small muted heading above a group. */
export interface MenuHeadingEntry {
  type: 'heading';
  id?: string;
  label: ReactNode;
}

/** A divider line. `'-'` works too. */
export interface MenuDividerEntry {
  type: 'divider';
  id?: string;
}

/** One entry of a data-driven menu. Falsy entries are skipped, so `cond && {...}` works. */
export type MenuEntry =
  | MenuActionEntry
  | MenuCheckboxEntry
  | MenuRadioEntry
  | MenuHeadingEntry
  | MenuDividerEntry
  | '-'
  | { divider: true }
  | false
  | null
  | undefined;

// ---- context ------------------------------------------------------------------------------------------------------

interface MenuCtx {
  /** Close every level of this menu. */
  closeAll: () => void;
  /** Phone action sheet: larger rows, no kbd hints. */
  sheet: boolean;
  /** Which submenu of this level is open. */
  openSub: string | null;
  setOpenSub: (id: string | null) => void;
  /** Close this level only (submenus: ArrowLeft). */
  closeLevel?: () => void;
  /** Placement of nested submenus. */
  dense: boolean;
}

const noop = () => {};
const MenuContext = createContext<MenuCtx>({
  closeAll: noop,
  sheet: false,
  openSub: null,
  setOpenSub: noop,
  dense: false,
});

/** Selector for rows the keyboard can reach. */
export const MENU_ITEM_SELECTOR =
  '[role="menuitem"]:not([disabled]):not([aria-disabled="true"]),[role="menuitemcheckbox"]:not([disabled]):not([aria-disabled="true"]),[role="menuitemradio"]:not([disabled]):not([aria-disabled="true"])';

// ---- list ---------------------------------------------------------------------------------------------------------

export interface MenuListProps extends HTMLAttributes<HTMLDivElement> {
  /** Data-driven entries (rendered before `children`). */
  items?: MenuEntry[];
  /** JSX parts (MenuItem, MenuCheckboxItem ...). */
  children?: ReactNode;
  /** Closes every level (passed by Menu and ContextMenu). */
  onCloseAll?: () => void;
  /** Close this level (submenus). */
  onCloseLevel?: () => void;
  /** Which row to focus when the list mounts (default `first`). */
  initialFocus?: 'first' | 'last' | 'none';
  /** Larger rows for the phone action sheet. */
  sheet?: boolean;
  /** Denser rows (the right-click menu). */
  dense?: boolean;
  /** Element to focus on Tab before the menu closes (the trigger). */
  returnFocusTo?: () => HTMLElement | null;
}

/**
 * The keyboard-driven list (role=menu): arrows move with wrapping, Home and End jump, Enter and Space select,
 * typing jumps to the next row starting with those letters, Tab closes. Escape is handled by the overlay layer.
 */
export const MenuList = forwardRef<HTMLDivElement, MenuListProps>(function MenuList(
  {
    items,
    children,
    onCloseAll,
    onCloseLevel,
    initialFocus = 'first',
    sheet = false,
    dense = false,
    returnFocusTo,
    className,
    onKeyDown,
    ...rest
  },
  ref,
) {
  const inherited = useContext(MenuContext);
  const own = useRef<HTMLDivElement>(null);
  const [openSub, setOpenSub] = useState<string | null>(null);
  const typed = useRef({ text: '', t: 0 as ReturnType<typeof setTimeout> | 0 });
  const closeAll = onCloseAll ?? inherited.closeAll;
  const listRef = useMergedRefs(own, ref);
  const enabled = () =>
    [...(own.current?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? [])].filter(
      (el) => el.closest('[role="menu"]') === own.current,
    );
  const focusItem = (el?: HTMLElement) => el?.focus({ preventScroll: false });

  useEffect(() => {
    if (initialFocus === 'none') return;
    const go = () => {
      const f = enabled();
      focusItem(initialFocus === 'last' ? f[f.length - 1] : f[0]);
    };
    if (!sheet) {
      go();
      return;
    }
    const t = setTimeout(go, 30);
    return () => clearTimeout(t);
  }, [initialFocus]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(typed.current.t || undefined), []);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    // Keys pressed inside a nested menu bubble through React portals; only handle our own rows.
    if (!(e.target instanceof Node) || !own.current?.contains(e.target)) return;
    const f = enabled();
    const i = f.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      focusItem(f[(n + f.length) % f.length]);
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
      case 'ArrowLeft':
        if (onCloseLevel) {
          e.preventDefault();
          onCloseLevel();
        }
        return;
      case 'Tab':
        returnFocusTo?.()?.focus();
        closeAll();
        return;
    }
    if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const t = typed.current;
      clearTimeout(t.t || undefined);
      t.text += e.key.toLowerCase();
      t.t = setTimeout(() => (t.text = ''), 600);
      const names = f.map((el) => (el.dataset.text ?? el.textContent ?? '').trim().toLowerCase());
      // The same letter pressed again cycles; a longer prefix narrows from the current row.
      const cycle = t.text.length > 1 && [...t.text].every((c) => c === t.text[0]);
      const prefix = cycle ? t.text[0] : t.text;
      const from = cycle || t.text.length === 1 ? i + 1 : Math.max(i, 0);
      for (let k = 0; k < f.length; k++) {
        const idx = (from + k) % f.length;
        if (names[idx].startsWith(prefix)) {
          e.preventDefault();
          focusItem(f[idx]);
          break;
        }
      }
    }
  };

  const ctx: MenuCtx = { closeAll, sheet, openSub, setOpenSub, closeLevel: onCloseLevel, dense };
  return (
    <MenuContext.Provider value={ctx}>
      <div
        {...rest}
        ref={listRef}
        role="menu"
        tabIndex={-1}
        aria-orientation="vertical"
        data-jk="menu-list"
        onKeyDown={onKey}
        className={cx('jk-menu', sheet && 'jk-menu-sheet', dense && 'jk-menu-dense', className)}
      >
        {items && renderEntries(items)}
        {children}
      </div>
    </MenuContext.Provider>
  );
});

const isDivider = (e: MenuEntry): boolean =>
  e === '-' || (typeof e === 'object' && !!e && ('divider' in e || (e as MenuDividerEntry).type === 'divider'));

/** Renders data entries with the JSX parts. */
export function renderEntries(entries: MenuEntry[]): ReactNode[] {
  return entries.map((e, i) => {
    if (!e) return null;
    if (isDivider(e)) return <MenuSeparator key={(e as MenuDividerEntry).id ?? `d${i}`} />;
    const it = e as Exclude<MenuEntry, '-' | false | null | undefined | { divider: true } | MenuDividerEntry>;
    const key = it.id ?? `i${i}`;
    if (it.type === 'heading') return <MenuHeading key={key}>{it.label}</MenuHeading>;
    if (it.type === 'checkbox')
      return (
        <MenuCheckboxItem
          key={key}
          checked={it.checked}
          onCheckedChange={it.onCheckedChange}
          icon={it.icon}
          kbd={it.kbd}
          disabled={it.disabled}
          text={it.text}
          closeOnSelect={it.closeOnSelect}
        >
          {it.label}
        </MenuCheckboxItem>
      );
    if (it.type === 'radio')
      return (
        <MenuRadioItem
          key={key}
          checked={it.checked}
          onSelect={it.onSelect}
          icon={it.icon}
          kbd={it.kbd}
          disabled={it.disabled}
          text={it.text}
          keepOpen={it.keepOpen}
        >
          {it.label}
        </MenuRadioItem>
      );
    if (it.items)
      return (
        <MenuSub key={key} label={it.label} icon={it.icon} disabled={it.disabled} text={it.text} items={it.items} />
      );
    return (
      <MenuItem
        key={key}
        icon={it.icon}
        kbd={it.kbd}
        danger={it.danger}
        disabled={it.disabled}
        text={it.text}
        keepOpen={it.keepOpen}
        onSelect={it.onSelect ?? it.onClick}
      >
        {it.label}
      </MenuItem>
    );
  });
}

// ---- rows ---------------------------------------------------------------------------------------------------------

interface RowBaseProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onSelect'> {
  /** Leading icon. */
  icon?: ReactNode;
  /** Shortcut hint at the right. */
  kbd?: ReactNode;
  /** Type-ahead text when children are not plain text. */
  text?: string;
}

function rowText(children: ReactNode, text?: string) {
  return text ?? (typeof children === 'string' ? children : undefined);
}

function RowContent({
  lead,
  children,
  kbd,
  trail,
}: {
  lead?: ReactNode;
  children: ReactNode;
  kbd?: ReactNode;
  trail?: ReactNode;
}) {
  const { sheet } = useContext(MenuContext);
  return (
    <>
      {lead}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {kbd != null && kbd !== false && !sheet && (
        <kbd data-jk-part="kbd" aria-hidden="true" className="jk-menu-kbd">
          {kbd}
        </kbd>
      )}
      {trail}
    </>
  );
}

export interface MenuItemProps extends RowBaseProps {
  /** Destructive action: loss color. */
  danger?: boolean;
  /** Runs on selection, after the menu closed. */
  onSelect?: () => void;
  /** Keep the menu open after selection. */
  keepOpen?: boolean;
}

/** An action row (role menuitem). */
export const MenuItem = forwardRef<HTMLButtonElement, MenuItemProps>(function MenuItem(
  { icon, kbd, text, danger, onSelect, keepOpen, children, className, onClick, onMouseEnter, ...rest },
  ref,
) {
  const { closeAll, setOpenSub } = useContext(MenuContext);
  return (
    <button
      {...rest}
      ref={ref}
      type="button"
      role="menuitem"
      tabIndex={-1}
      data-text={rowText(children, text)}
      data-danger={danger || undefined}
      className={cx('jk-menu-item focus-visible:outline-none', className)}
      onMouseEnter={(e) => {
        onMouseEnter?.(e);
        setOpenSub(null);
        if (!rest.disabled) e.currentTarget.focus({ preventScroll: true });
      }}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        if (!keepOpen) closeAll();
        onSelect?.();
      }}
    >
      <RowContent lead={icon && <span className="jk-menu-icon">{icon}</span>} kbd={kbd}>
        {children}
      </RowContent>
    </button>
  );
});

export interface MenuCheckboxItemProps extends RowBaseProps {
  /** Checked state. */
  checked: boolean;
  /** Called with the new value. */
  onCheckedChange?: (checked: boolean) => void;
  /** Close the menu after toggling (default false). */
  closeOnSelect?: boolean;
}

/** A row with a check mark (role menuitemcheckbox). */
export const MenuCheckboxItem = forwardRef<HTMLButtonElement, MenuCheckboxItemProps>(function MenuCheckboxItem(
  { icon, kbd, text, checked, onCheckedChange, closeOnSelect = false, children, className, onClick, ...rest },
  ref,
) {
  const { closeAll, setOpenSub } = useContext(MenuContext);
  return (
    <button
      {...rest}
      ref={ref}
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      tabIndex={-1}
      data-text={rowText(children, text)}
      className={cx('jk-menu-item focus-visible:outline-none', className)}
      onMouseEnter={(e) => {
        setOpenSub(null);
        if (!rest.disabled) e.currentTarget.focus({ preventScroll: true });
      }}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        if (closeOnSelect) closeAll();
        onCheckedChange?.(!checked);
      }}
    >
      <RowContent
        lead={
          <span className="jk-menu-check" aria-hidden="true">
            {checked && <GlyphCheck size={14} />}
          </span>
        }
        kbd={kbd}
      >
        {icon && <span className="jk-menu-icon mr-2 inline-flex align-middle">{icon}</span>}
        {children}
      </RowContent>
    </button>
  );
});

export interface MenuRadioItemProps extends RowBaseProps {
  /** Selected state. */
  checked: boolean;
  /** Called when picked. */
  onSelect?: () => void;
  /** Keep the menu open after picking. */
  keepOpen?: boolean;
}

/** One option of a radio set (role menuitemradio). Wrap a set in `MenuGroup` with a label. */
export const MenuRadioItem = forwardRef<HTMLButtonElement, MenuRadioItemProps>(function MenuRadioItem(
  { icon, kbd, text, checked, onSelect, keepOpen, children, className, onClick, ...rest },
  ref,
) {
  const { closeAll, setOpenSub } = useContext(MenuContext);
  return (
    <button
      {...rest}
      ref={ref}
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      tabIndex={-1}
      data-text={rowText(children, text)}
      className={cx('jk-menu-item focus-visible:outline-none', className)}
      onMouseEnter={(e) => {
        setOpenSub(null);
        if (!rest.disabled) e.currentTarget.focus({ preventScroll: true });
      }}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        if (!keepOpen) closeAll();
        onSelect?.();
      }}
    >
      <RowContent
        lead={
          <span className="jk-menu-check" aria-hidden="true">
            {checked && <GlyphDot size={14} />}
          </span>
        }
        kbd={kbd}
      >
        {icon && <span className="jk-menu-icon mr-2 inline-flex align-middle">{icon}</span>}
        {children}
      </RowContent>
    </button>
  );
});

/** A divider between groups. */
export function MenuSeparator({ className }: { className?: string }) {
  return <div role="separator" className={cx('jk-menu-sep', className)} />;
}

/** A muted heading above a group of rows (not focusable). */
export function MenuHeading({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div role="presentation" data-jk-part="heading" className={cx('jk-menu-heading', className)}>
      {children}
    </div>
  );
}

/** Groups rows under an accessible label (radio sets). */
export function MenuGroup({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      {children}
    </div>
  );
}

export interface MenuSubProps {
  /** Row text. */
  label: ReactNode;
  /** Leading icon. */
  icon?: ReactNode;
  /** Disabled rows cannot open. */
  disabled?: boolean;
  /** Type-ahead text. */
  text?: string;
  /** Nested entries. */
  items?: MenuEntry[];
  /** Nested JSX parts. */
  children?: ReactNode;
}

/** A row that opens a nested menu on hover, click, Enter, Space or ArrowRight. ArrowLeft and Escape close it. */
export function MenuSub({ label, icon, disabled, text, items, children }: MenuSubProps) {
  const parent = useContext(MenuContext);
  const id = useStableId(undefined, 'jk-sub');
  const row = useRef<HTMLButtonElement>(null);
  const open = parent.openSub === id;
  const [focusAt, setFocusAt] = useState<'first' | 'none'>('first');
  const openSub = (focus: 'first' | 'none') => {
    setFocusAt(focus);
    parent.setOpenSub(id);
  };
  const closeSub = () => {
    if (parent.openSub === id) parent.setOpenSub(null);
    row.current?.focus({ preventScroll: true });
  };
  if (parent.sheet) {
    // Action sheets flatten submenus into a headed group.
    return (
      <>
        <MenuHeading>{label}</MenuHeading>
        {items && renderEntries(items)}
        {children}
      </>
    );
  }
  return (
    <>
      <button
        ref={row}
        type="button"
        role="menuitem"
        tabIndex={-1}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        data-text={rowText(label, text)}
        className="jk-menu-item focus-visible:outline-none"
        onMouseEnter={(e) => {
          e.currentTarget.focus({ preventScroll: true });
          if (!disabled) openSub('none');
        }}
        onClick={() => openSub('first')}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            openSub('first');
          }
        }}
      >
        <RowContent
          lead={icon && <span className="jk-menu-icon">{icon}</span>}
          trail={<GlyphChevronRight size={14} className="ml-auto shrink-0 opacity-60" />}
        >
          {label}
        </RowContent>
      </button>
      <Popover
        open={open}
        onOpenChange={(o) => !o && parent.setOpenSub(null)}
        anchor={row}
        placement="right-start"
        offset={2}
        role="presentation"
        trapFocus={false}
        closeOnScroll
      >
        <MenuList
          items={items}
          onCloseAll={parent.closeAll}
          onCloseLevel={closeSub}
          initialFocus={focusAt}
          dense={parent.dense}
          aria-label={typeof label === 'string' ? label : text}
        >
          {children}
        </MenuList>
      </Popover>
    </>
  );
}
