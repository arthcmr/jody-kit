import { forwardRef, useEffect, useId, useRef, type ForwardedRef, type HTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../internal/cx';
import { useFocusTrap, useReturnFocus } from '../internal/focus';
import { useIsPhone } from '../internal/media';
import { useMergedRefs } from '../internal/mergeRefs';
import { usePresence } from '../internal/presence';
import { useScrollLock } from '../internal/scrollLock';
import { useSwipeDismiss } from '../internal/swipe';
import { GlyphX } from './_glyphs';
import { BottomSheet } from './BottomSheet';
import { CLOSE_ATTR, SCROLL_ATTR, useInitialFocusTarget, useScrollableRegion, type InitialFocus } from './dialog';
import { useLayerEscape, useOverlayLayer } from './stack';

/** Where the sheet comes from. `full` covers the screen (the settings sheet). */
export type SheetSide = 'left' | 'right' | 'bottom' | 'full';

export interface SheetProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Shown while true. */
  open: boolean;
  /** Called on the close button, Escape and a backdrop click. */
  onClose: () => void;
  /** Side it slides in from (default `right`). */
  side?: SheetSide;
  /** Heading, also the accessible name. Without one pass `aria-label`. */
  title?: ReactNode;
  /** Muted line under the title. */
  subtitle?: ReactNode;
  /** Header content before the close button (links, a menu). */
  actions?: ReactNode;
  /** Sticky footer below the body. */
  footer?: ReactNode;
  /** Left navigation column of a `full` sheet (220 px, hidden on phones). */
  nav?: ReactNode;
  /** Body content (scrolls). */
  children?: ReactNode;
  /** Tailwind width classes of a side panel (default `max-w-xl`). */
  width?: string;
  /** What to focus on open (default: the panel itself). */
  initialFocus?: InitialFocus;
  /** Close on a backdrop click (side panels only; default true). */
  closeOnBackdrop?: boolean;
  /** Close on Escape (default true). */
  closeOnEscape?: boolean;
  /** Lowest z-index of this sheet. The settings sheet uses 80, so dialogs it opens land at 90. */
  floor?: number;
  /** Hide the close button. */
  hideClose?: boolean;
  /** Called after the exit animation, once the panel is gone. */
  onExited?: () => void;
  /** Classes for the scrolling body. */
  bodyClassName?: string;
  /** Extra classes for the panel. */
  className?: string;
  /** Visible strings. */
  labels?: { close?: string };
}

const EXIT_MS = 180;

/**
 * Side panel (left or right), bottom sheet, or full-screen sheet. Focus moves in and returns to the trigger, Tab stays
 * inside, Escape closes the top layer only, and anything opened from it stacks above. Side panels become full-screen
 * sheets on phones (swipe the header down to close).
 */
export const Sheet = forwardRef<HTMLDivElement, SheetProps>(function Sheet(props, forwarded) {
  if (props.side === 'bottom') {
    const rest: Partial<SheetProps> = { ...props };
    for (const k of ['side', 'subtitle', 'actions', 'nav', 'width', 'hideClose', 'onExited'] as const) delete rest[k];
    return <BottomSheet ref={forwarded} {...(rest as SheetProps)} />;
  }
  return <SidePanel {...props} forwarded={forwarded} />;
});

function SidePanel({
  open,
  onClose,
  side = 'right',
  title,
  subtitle,
  actions,
  footer,
  nav,
  children,
  width = 'max-w-xl',
  initialFocus,
  closeOnBackdrop = true,
  closeOnEscape = true,
  floor,
  hideClose,
  onExited,
  bodyClassName,
  className,
  labels,
  forwarded,
  'aria-label': ariaLabel,
  ...rest
}: SheetProps & { forwarded: ForwardedRef<HTMLDivElement> }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const phone = useIsPhone();
  const full = side === 'full';
  const swipe = useSwipeDismiss(ref, onClose, 'down');
  const { mounted, closing } = usePresence(open, EXIT_MS);
  const layer = useOverlayLayer(open, undefined, { floor });
  const wasMounted = useRef(mounted);
  const exited = useRef(onExited);
  exited.current = onExited;
  useEffect(() => {
    if (wasMounted.current && !mounted) exited.current?.();
    wasMounted.current = mounted;
  }, [mounted]);
  useScrollLock(open, { touchOnly: !full });
  useLayerEscape(layer, open && closeOnEscape, onClose);
  useReturnFocus(open, ref);
  const target = useInitialFocusTarget(ref, initialFocus, { panelFirst: true });
  useFocusTrap(ref, open, { initialFocus: target, isTop: layer.isTop });
  const [bodyRef, bodyTab] = useScrollableRegion();
  const panelRef = useMergedRefs(ref, forwarded);
  if (!mounted || typeof document === 'undefined') return null;
  const close = !hideClose && (
    <button
      type="button"
      {...{ [CLOSE_ATTR]: '' }}
      data-jk-part="close"
      onClick={onClose}
      aria-label={labels?.close ?? 'Close'}
      className={
        full
          ? 'tap focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink hover:bg-paper-3'
          : 'tap focus-ring -mr-1.5 shrink-0 rounded-lg p-1.5 text-ink-3 hover:bg-paper-3 hover:text-ink'
      }
    >
      <GlyphX size={full ? 18 : 16} />
    </button>
  );
  const dialogProps = {
    ...rest,
    ref: panelRef,
    role: 'dialog',
    'aria-modal': true as const,
    'aria-labelledby': title ? titleId : undefined,
    'aria-label': title ? undefined : ariaLabel,
    tabIndex: -1,
  };

  if (full) {
    return createPortal(
      <div
        {...dialogProps}
        data-overlay="sheet"
        data-jk="sheet"
        data-side="full"
        data-jk-layer=""
        style={{ ...rest.style, zIndex: layer.zIndex }}
        className={cx('jk-sheet-full fixed inset-0 flex focus:outline-none', closing && 'jk-sheet-closing', className)}
      >
        {nav && (
          <nav data-jk-part="nav" className="w-[220px] shrink-0 border-r border-line px-3 py-6 max-sm:hidden">
            {nav}
          </nav>
        )}
        <main
          ref={bodyRef}
          tabIndex={bodyTab}
          {...{ [SCROLL_ATTR]: '' }}
          className={cx('min-w-0 flex-1 overflow-y-auto px-10 py-8 max-sm:px-4', bodyClassName)}
        >
          {(title || close || actions) && (
            <div data-jk-part="header" className="mb-6 flex items-center justify-between gap-3">
              <div className="min-w-0">
                {title && (
                  <h2 id={titleId} className="truncate text-[20px] font-semibold text-ink">
                    {title}
                  </h2>
                )}
                {subtitle && <div className="mt-0.5 text-[13px] text-ink-3">{subtitle}</div>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {actions}
                {close}
              </div>
            </div>
          )}
          <div className="max-w-[720px]">{children}</div>
          {footer && <div className="mt-6 max-w-[720px]">{footer}</div>}
        </main>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div
      data-overlay="sheet"
      data-jk-layer=""
      style={{ zIndex: layer.zIndex }}
      className={cx(
        'fixed inset-0 flex',
        side === 'left' ? 'justify-start' : 'justify-end',
        closing && 'jk-sheet-closing',
      )}
    >
      <div
        className="jk-backdrop jk-fade-in absolute inset-0"
        aria-hidden="true"
        data-testid="sheet-backdrop"
        onMouseDown={() => closeOnBackdrop && layer.isTop() && onClose()}
      />
      <div
        {...dialogProps}
        data-jk="sheet"
        data-side={side}
        className={cx(
          'jk-sheet relative flex h-full w-full flex-col focus:outline-none',
          phone ? 'jk-sheet-phone max-w-none' : side === 'left' ? 'jk-sheet-left' : 'jk-sheet-right',
          !phone && width,
          className,
        )}
      >
        <header
          {...(phone ? swipe : {})}
          data-jk-part="header"
          style={phone ? { paddingTop: 'max(1.25rem, env(safe-area-inset-top))' } : undefined}
          className="relative flex items-start justify-between gap-3 border-b border-line-2 px-6 py-4 phone:px-4 phone:pb-3"
        >
          {phone && (
            <span
              className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            {title && (
              <h2 id={titleId} className="truncate text-base font-semibold text-ink">
                {title}
              </h2>
            )}
            {subtitle && <div className="mt-0.5 text-sm text-ink-3">{subtitle}</div>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            {close}
          </div>
        </header>
        <div
          ref={bodyRef}
          tabIndex={bodyTab}
          {...{ [SCROLL_ATTR]: '' }}
          data-jk-part="body"
          className={cx(
            'min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5 phone:px-4',
            !footer && 'm-safe-b',
            bodyClassName,
          )}
        >
          {children}
        </div>
        {footer && (
          <div
            data-jk-part="footer"
            className="m-safe-b-sm sticky bottom-0 shrink-0 border-t border-line-2 bg-paper px-6 py-3 phone:px-4"
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Right-side Sheet (alias with `side` defaulting to `right`). */
export const Drawer = forwardRef<HTMLDivElement, SheetProps>(function Drawer(props, ref) {
  return <Sheet ref={ref} side="right" {...props} />;
});

/** Props of Drawer (same as Sheet). */
export type DrawerProps = SheetProps;
