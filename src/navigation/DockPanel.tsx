import {
  forwardRef,
  useId,
  useRef,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { IconChevronUp, IconDots, IconResizeGrip } from '../icons';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { Menu, type MenuEntry } from '../overlays';

/** A size the user dragged a panel to. `height: null` means "share the column again" (double-click on the bottom edge). */
export interface DockPanelSize {
  /** Width in px (only from the corner handle). */
  width?: number;
  /** Height in px, or null to go back to automatic. */
  height?: number | null;
}

/** Visible strings of a dock panel. */
export interface DockPanelLabels {
  collapse: string;
  expand: (title: string) => string;
  menu: (title: string) => string;
  resizeHeight: string;
  resizeCorner: string;
}

const DEFAULT_LABELS: DockPanelLabels = {
  collapse: 'Collapse',
  expand: (t) => `Open ${t}`,
  menu: (t) => `${t} menu`,
  resizeHeight: 'Panel height. Double-click to share the column again',
  resizeCorner: 'Resize the panel',
};

export interface DockPanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Name in the header and of the region. */
  title: string;
  /** Icon at the left of the header (26 px slot). */
  icon?: ReactNode;
  /** Controls between the title and the menu: a view switch, an add button. Hidden while collapsed. */
  actions?: ReactNode;
  /** Rows of the ⋯ menu. Without them there is no menu button. */
  menu?: MenuEntry[];
  /** Controlled collapsed state. */
  collapsed?: boolean;
  /** Initial state when uncontrolled. */
  defaultCollapsed?: boolean;
  /** Called with every requested change. Without it (and uncontrolled) the panel still folds. Set `collapsible={false}` to hide the arrow. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Show the fold arrow (default true). */
  collapsible?: boolean;
  /** Which sidebar it sits in: the corner handle faces the board. Default `left`. */
  side?: 'left' | 'right';
  /** Fixed height in px. Without it the panel fills its slot (`h-full`). */
  height?: number | null;
  /** Called while a handle is dragged and on key presses. Without it the panel has no resize handles. */
  onResize?: (size: DockPanelSize) => void;
  /** Smallest width in px (default 260). */
  minWidth?: number;
  /** Largest width in px (default 640). */
  maxWidth?: number;
  /** Smallest height in px (default 120). */
  minHeight?: number;
  /** Pointer down on the header, for the app's drag-to-dock. Buttons inside the header do not start it. */
  onHeaderPointerDown?: (e: ReactPointerEvent<HTMLElement>) => void;
  /** The panel content (a registered widget's body). It scrolls. */
  children?: ReactNode;
  /** Visible strings. */
  labels?: Partial<DockPanelLabels>;
}

const STEP = 16;

/**
 * The window docked widgets live in: a 56 px header (icon, title, actions, menu, fold arrow), a scrolling body slot, and
 * optional resize handles (bottom edge for height, corner for both). It owns no layout: a Sidebar stacks it.
 */
export const DockPanel = forwardRef<HTMLElement, DockPanelProps>(function DockPanel(
  {
    title,
    icon,
    actions,
    menu,
    collapsed: collapsedProp,
    defaultCollapsed = false,
    onCollapsedChange,
    collapsible = true,
    side = 'left',
    height,
    onResize,
    minWidth = 260,
    maxWidth = 640,
    minHeight = 120,
    onHeaderPointerDown,
    children,
    labels,
    className,
    style,
    ...rest
  },
  ref,
) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const id = useId();
  const [collapsed, setCollapsed] = useControllable<boolean>({
    value: collapsedProp,
    defaultValue: defaultCollapsed,
    onChange: onCollapsedChange,
  });
  const self = useRef<HTMLElement | null>(null);
  const drag = useRef<{ x: number; y: number; w: number; h: number; heightOnly: boolean } | null>(null);
  const dir = side === 'right' ? -1 : 1;

  const setRefs = (el: HTMLElement | null) => {
    self.current = el;
    if (typeof ref === 'function') ref(el);
    else if (ref) (ref as { current: HTMLElement | null }).current = el;
  };

  const start = (heightOnly: boolean) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !self.current) return;
    e.preventDefault();
    e.stopPropagation();
    const box = self.current.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, w: box.width, h: box.height, heightOnly };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const size: DockPanelSize = { height: Math.max(minHeight, Math.round(d.h + e.clientY - d.y)) };
    if (!d.heightOnly) size.width = Math.max(minWidth, Math.min(maxWidth, Math.round(d.w + dir * (e.clientX - d.x))));
    onResize?.(size);
  };
  const end = (e: ReactPointerEvent<HTMLElement>) => {
    drag.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };
  const nudge = (e: KeyboardEvent<HTMLElement>, heightOnly: boolean) => {
    const box = self.current?.getBoundingClientRect();
    if (!box) return;
    const size: DockPanelSize = {};
    if (e.key === 'ArrowDown') size.height = Math.max(minHeight, Math.round((height ?? box.height) + STEP));
    else if (e.key === 'ArrowUp') size.height = Math.max(minHeight, Math.round((height ?? box.height) - STEP));
    else if (!heightOnly && e.key === 'ArrowRight')
      size.width = Math.max(minWidth, Math.min(maxWidth, Math.round(box.width + dir * STEP)));
    else if (!heightOnly && e.key === 'ArrowLeft')
      size.width = Math.max(minWidth, Math.min(maxWidth, Math.round(box.width - dir * STEP)));
    else return;
    e.preventDefault();
    onResize?.(size);
  };

  const headerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (!onHeaderPointerDown) return;
    if ((e.target as HTMLElement).closest('button,a,input,textarea,select,[data-nodrag]')) return;
    onHeaderPointerDown(e);
  };

  const iconBtn =
    'tap focus-ring grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] text-mute transition hover:bg-panel2 hover:text-ink';
  return (
    <section
      ref={setRefs}
      aria-labelledby={`${id}-title`}
      data-jk="dock-panel"
      data-docked=""
      data-collapsed={collapsed ? 'true' : undefined}
      className={cx(
        'relative flex w-full flex-col rounded-[24px] border border-pline bg-panel text-ink shadow-sh',
        !collapsed && height == null && 'h-full',
        className,
      )}
      style={!collapsed && height != null ? { height, ...style } : style}
      {...rest}
    >
      <header
        data-jk-part="header"
        onPointerDown={headerDown}
        className={cx('flex h-[56px] shrink-0 items-center gap-2 pl-4 pr-2', !collapsed && 'border-b border-pline')}
      >
        {icon != null && (
          <span data-jk-part="icon" className="grid h-[26px] w-[26px] flex-none place-items-center">
            {icon}
          </span>
        )}
        <h3
          id={`${id}-title`}
          className="m-0 min-w-0 flex-1 truncate font-sans text-[15px] font-bold leading-tight tracking-[-0.01em] text-ink"
        >
          {title}
        </h3>
        {!collapsed && actions}
        {menu && menu.length > 0 && (
          <Menu
            items={menu}
            placement="bottom-end"
            title={title}
            aria-label={L.menu(title)}
            menuClassName="w-[220px]"
            trigger={({ open: _o, ...p }) => (
              <button {...p} type="button" data-nodrag="" aria-label={L.menu(title)} className={iconBtn}>
                <IconDots size={17} />
              </button>
            )}
          />
        )}
        {collapsible && (
          <button
            type="button"
            data-nodrag=""
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? L.expand(title) : L.collapse}
            aria-expanded={!collapsed}
            className={iconBtn}
          >
            <IconChevronUp size={18} className={cx('transition-transform duration-200', collapsed && 'rotate-180')} />
          </button>
        )}
      </header>
      {!collapsed && (
        <>
          <div data-jk-part="body" data-scroll="" className="min-h-0 flex-1 overflow-auto rounded-b-[23px]">
            {children}
          </div>
          {onResize && (
            <>
              <div
                role="separator"
                aria-orientation="horizontal"
                aria-label={L.resizeHeight}
                aria-valuenow={Math.round(height ?? self.current?.offsetHeight ?? minHeight)}
                aria-valuemin={minHeight}
                tabIndex={0}
                data-nodrag=""
                data-jk-part="resize-height"
                onPointerDown={start(true)}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
                onDoubleClick={() => onResize({ height: null })}
                onKeyDown={(e) => nudge(e, true)}
                title={L.resizeHeight}
                className="focus-ring absolute -bottom-1 left-6 right-6 z-10 h-2.5 cursor-ns-resize rounded-full"
              />
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label={L.resizeCorner}
                aria-valuenow={Math.round(self.current?.offsetWidth || minWidth)}
                aria-valuemin={minWidth}
                aria-valuemax={maxWidth}
                tabIndex={0}
                data-nodrag=""
                data-jk-part="resize-corner"
                onPointerDown={start(false)}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
                onKeyDown={(e) => nudge(e, false)}
                title={L.resizeCorner}
                className={cx(
                  'focus-ring absolute bottom-0 z-10 h-5 w-5',
                  side === 'right' ? 'left-0 cursor-sw-resize' : 'right-0 cursor-se-resize',
                )}
              >
                <IconResizeGrip
                  size="100%"
                  className={cx('text-ink-4 opacity-50', side === 'right' && '-scale-x-100')}
                />
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
});
