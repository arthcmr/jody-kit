import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { Sheet } from '../overlays';
import { BreakpointProvider, useBreakpoint, type Breakpoint } from './breakpoint';

/** Visible strings of the shell. */
export interface AppShellLabels {
  /** Name of the main region. */
  main: string;
  /** Name of the left sidebar (also the sheet heading below 1024 px). */
  leftSidebar: string;
  /** Name of the right sidebar (also the sheet heading below 1024 px). */
  rightSidebar: string;
  /** Name of the close button of a sidebar sheet. */
  closeSidebar: string;
}

const DEFAULT_LABELS: AppShellLabels = {
  main: 'Board',
  leftSidebar: 'Left panels',
  rightSidebar: 'Right panels',
  closeSidebar: 'Close panels',
};

export interface AppShellProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** Top bar. It floats over the board; give interactive parts `pointer-events-auto` (the kit TopBar does). */
  topBar?: ReactNode;
  /** Content of the left sidebar (a Sidebar with DockPanels). Hidden when it is `undefined`. */
  leftSidebar?: ReactNode;
  /** Content of the right sidebar. */
  rightSidebar?: ReactNode;
  /** The bottom tool dock, centred above the bottom edge between the sidebars. */
  dock?: ReactNode;
  /** Bottom left, level with the dock (history, updates). Sits above the dock on phones. */
  bottomStart?: ReactNode;
  /** Right, just above the dock (the zoom control). */
  bottomEnd?: ReactNode;
  /** Anything that floats above the chrome (bubbles, toasts, the agent cursor). Rendered last, not clipped. */
  overlays?: ReactNode;
  /** The board or page. */
  children?: ReactNode;
  /** Controlled open state of the left sidebar. */
  leftOpen?: boolean;
  /** Initial state when uncontrolled. Default: open on desktop, closed below 1024 px. */
  defaultLeftOpen?: boolean;
  /** Called with every requested change of the left sidebar. */
  onLeftOpenChange?: (open: boolean) => void;
  /** Controlled open state of the right sidebar. */
  rightOpen?: boolean;
  /** Initial state when uncontrolled. Default: open on desktop, closed below 1024 px. */
  defaultRightOpen?: boolean;
  /** Called with every requested change of the right sidebar. */
  onRightOpenChange?: (open: boolean) => void;
  /** Width of the left sidebar in px (default 320). */
  leftWidth?: number;
  /** Width of the right sidebar in px (default 320). */
  rightWidth?: number;
  /** Force a layout class instead of measuring the viewport. */
  breakpoint?: Breakpoint;
  /** Visible strings. */
  labels?: Partial<AppShellLabels>;
}

/**
 * The full-page layout: board in the middle, optional sidebars either side, top bar and dock floating over it. From
 * 1024 px the sidebars sit inline and publish their width as `--dock-l` and `--dock-r`; on a tablet they become side sheets
 * (one at a time) and on a phone bottom sheets. Chrome children read the layout class through `useBreakpoint`.
 */
export const AppShell = forwardRef<HTMLDivElement, AppShellProps>(function AppShell(
  {
    topBar,
    leftSidebar,
    rightSidebar,
    dock,
    bottomStart,
    bottomEnd,
    overlays,
    children,
    leftOpen,
    defaultLeftOpen,
    onLeftOpenChange,
    rightOpen,
    defaultRightOpen,
    onRightOpenChange,
    leftWidth = 320,
    rightWidth = 320,
    breakpoint,
    labels,
    className,
    style,
    ...rest
  },
  ref,
) {
  const bp = useBreakpoint(breakpoint);
  const L = { ...DEFAULT_LABELS, ...labels };
  const desktop = bp === 'desktop';
  const [left, setLeft] = useControllable<boolean>({
    value: leftOpen,
    defaultValue: defaultLeftOpen ?? desktop,
    onChange: onLeftOpenChange,
  });
  const [right, setRight] = useControllable<boolean>({
    value: rightOpen,
    defaultValue: defaultRightOpen ?? desktop,
    onChange: onRightOpenChange,
  });
  const hasLeft = leftSidebar !== undefined && leftSidebar !== null && leftSidebar !== false;
  const hasRight = rightSidebar !== undefined && rightSidebar !== null && rightSidebar !== false;
  const showLeft = hasLeft && left;
  const showRight = hasRight && right;
  const dockL = desktop && showLeft ? leftWidth : 0;
  const dockR = desktop && showRight ? rightWidth : 0;
  const phone = bp === 'phone';
  const sheetSide = phone ? 'bottom' : undefined;

  const vars = { '--dock-l': `${dockL}px`, '--dock-r': `${dockR}px`, ...style } as CSSProperties;

  // One side at a time below 1024 px: with both open the left sheet shows and the right waits.
  const sheetLeft = !desktop && showLeft;
  const sheetRight = !desktop && showRight && !sheetLeft;

  return (
    <BreakpointProvider value={bp}>
      <div
        ref={ref}
        data-jk="app-shell"
        data-breakpoint={bp}
        style={vars}
        className={cx('relative flex h-full min-h-0 w-full overflow-hidden bg-canvas text-ink', className)}
        {...rest}
      >
        {desktop && showLeft && (
          <aside
            aria-label={L.leftSidebar}
            data-jk-part="left-sidebar"
            style={{ width: leftWidth }}
            className="relative z-sidebar flex shrink-0 flex-col overflow-y-auto overflow-x-hidden border-r border-pline bg-track pb-[88px] pt-[68px]"
          >
            {leftSidebar}
          </aside>
        )}
        <main
          aria-label={L.main}
          data-jk-part="main"
          tabIndex={-1}
          className="relative min-w-0 flex-1 overflow-hidden outline-none"
        >
          {children}
        </main>
        {desktop && showRight && (
          <aside
            aria-label={L.rightSidebar}
            data-jk-part="right-sidebar"
            style={{ width: rightWidth }}
            className="relative z-sidebar flex shrink-0 flex-col overflow-y-auto overflow-x-hidden border-l border-pline bg-track pb-[88px] pt-[68px]"
          >
            {rightSidebar}
          </aside>
        )}

        {topBar != null && topBar !== false && (
          <div data-jk-part="top-bar-slot" className="pointer-events-none absolute inset-x-0 top-0 z-topbar">
            {topBar}
          </div>
        )}
        {bottomStart != null && bottomStart !== false && (
          <div
            data-jk-part="bottom-start"
            style={desktop ? { left: `calc(16px + ${dockL}px)` } : undefined}
            className={cx(
              'absolute z-chrome flex items-center gap-2',
              desktop ? 'bottom-[26px]' : 'bottom-[88px] left-3',
            )}
          >
            {bottomStart}
          </div>
        )}
        {bottomEnd != null && bottomEnd !== false && (
          <div
            data-jk-part="bottom-end"
            style={desktop ? { right: `calc(16px + ${dockR}px)` } : undefined}
            className={cx('absolute z-chrome-panel', desktop ? 'bottom-[104px]' : 'bottom-[88px] right-3')}
          >
            {bottomEnd}
          </div>
        )}
        {dock != null && dock !== false && (
          <div
            data-jk-part="dock-slot"
            style={desktop ? { left: `calc(116px + ${dockL}px)`, right: `calc(16px + ${dockR}px)` } : undefined}
            className={cx(
              'pointer-events-none absolute z-dock flex justify-center',
              desktop ? 'bottom-4' : phone ? 'inset-x-0 bottom-0' : 'inset-x-3 bottom-3',
            )}
          >
            {dock}
          </div>
        )}
        {overlays}

        {hasLeft && !desktop && (
          <Sheet
            open={sheetLeft}
            onClose={() => setLeft(false)}
            side={sheetSide ?? 'left'}
            title={L.leftSidebar}
            width="max-w-[380px]"
            floor={70}
            labels={{ close: L.closeSidebar }}
            bodyClassName="px-2 pb-4"
          >
            {leftSidebar}
          </Sheet>
        )}
        {hasRight && !desktop && (
          <Sheet
            open={sheetRight}
            onClose={() => setRight(false)}
            side={sheetSide ?? 'right'}
            title={L.rightSidebar}
            width="max-w-[380px]"
            floor={70}
            labels={{ close: L.closeSidebar }}
            bodyClassName="px-2 pb-4"
          >
            {rightSidebar}
          </Sheet>
        )}
      </div>
    </BreakpointProvider>
  );
});
