import { forwardRef, useId, useRef, type HTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../internal/cx';
import { useFocusTrap, useReturnFocus } from '../internal/focus';
import { useMergedRefs } from '../internal/mergeRefs';
import { usePresence } from '../internal/presence';
import { useScrollLock } from '../internal/scrollLock';
import { useSwipeDismiss } from '../internal/swipe';
import { GlyphX } from './_glyphs';
import { CLOSE_ATTR, SCROLL_ATTR, useInitialFocusTarget, useScrollableRegion, type InitialFocus } from './dialog';
import { useLayerEscape, useOverlayLayer } from './stack';

export interface BottomSheetProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Shown while true. */
  open: boolean;
  /** Called on the close button, Escape, a backdrop tap and a drag down past the threshold. */
  onClose: () => void;
  /** Heading. Without one pass `aria-label`. */
  title?: ReactNode;
  /** Sheet content (scrolls). */
  children?: ReactNode;
  /** Pinned below the body. */
  footer?: ReactNode;
  /** CSS max-height of the sheet (for example `85dvh`). */
  maxHeight?: string;
  /** What to focus on open (default: the sheet itself, so no keyboard opens on phones). */
  initialFocus?: InitialFocus;
  /** Close when the dimmed backdrop is tapped (default true). */
  closeOnBackdrop?: boolean;
  /** Close on Escape (default true). */
  closeOnEscape?: boolean;
  /** Lowest z-index. */
  floor?: number;
  /** Classes for the scrolling body (default `px-2`). */
  bodyClassName?: string;
  /** Extra classes for the sheet panel. */
  className?: string;
  /** Visible strings. */
  labels?: { close?: string };
}

const EXIT_MS = 180;

/**
 * Bottom sheet: drag handle, drag down to dismiss, page scroll locked on touch layouts, safe-area padding, focus
 * trapped and restored, Escape closes. Full width on phones, centered at 576 px wide above that.
 */
export const BottomSheet = forwardRef<HTMLDivElement, BottomSheetProps>(function BottomSheet(
  {
    open,
    onClose,
    title,
    children,
    footer,
    maxHeight,
    initialFocus,
    closeOnBackdrop = true,
    closeOnEscape = true,
    floor,
    bodyClassName,
    className,
    labels,
    'aria-label': ariaLabel,
    ...rest
  },
  forwarded,
) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const swipe = useSwipeDismiss(ref, onClose, 'down');
  const { mounted, closing } = usePresence(open, EXIT_MS);
  const layer = useOverlayLayer(open, undefined, { floor });
  useScrollLock(open);
  useLayerEscape(layer, open && closeOnEscape, onClose);
  useReturnFocus(open, ref);
  const target = useInitialFocusTarget(ref, initialFocus, { panelFirst: true });
  useFocusTrap(ref, open, { initialFocus: target, isTop: layer.isTop });
  const [bodyRef, bodyTab] = useScrollableRegion();
  const panelRef = useMergedRefs(ref, forwarded);
  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(
    <div
      data-overlay="sheet"
      data-jk-layer=""
      style={{ zIndex: layer.zIndex }}
      className={cx('m-overlay fixed inset-0 flex flex-col justify-end', closing && 'jk-sheet-closing')}
    >
      <div
        className="jk-backdrop jk-fade-in absolute inset-0"
        aria-hidden="true"
        data-testid="sheet-backdrop"
        onClick={(e) => {
          e.stopPropagation();
          if (closeOnBackdrop && layer.isTop()) onClose();
        }}
      />
      <div
        {...rest}
        ref={panelRef}
        data-jk="bottom-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel || 'Sheet'}
        style={maxHeight ? { ...rest.style, maxHeight } : rest.style}
        className={cx(
          'jk-sheet jk-sheet-bottom m-sheet relative flex flex-col focus:outline-none sm:mx-auto sm:w-full sm:max-w-xl',
          className,
        )}
      >
        <div {...swipe} data-jk-part="handle" className="shrink-0 touch-none px-4 pb-1 pt-2">
          <div className="mx-auto h-1 w-10 rounded-full bg-line" aria-hidden="true" />
          {title && (
            <div className="flex items-center justify-between gap-3 pb-1 pt-2">
              <h2 id={titleId} className="truncate text-sm font-semibold text-ink">
                {title}
              </h2>
              <button
                type="button"
                {...{ [CLOSE_ATTR]: '' }}
                onClick={onClose}
                className="tap focus-ring -mr-1.5 rounded-lg p-1.5 text-ink-3 hover:text-ink"
                aria-label={labels?.close ?? 'Close'}
              >
                <GlyphX size={16} />
              </button>
            </div>
          )}
        </div>
        <div
          ref={bodyRef}
          tabIndex={bodyTab}
          {...{ [SCROLL_ATTR]: '' }}
          className={cx('min-h-0 overflow-y-auto overscroll-contain px-2', !footer && 'm-safe-b-sm', bodyClassName)}
        >
          {children}
        </div>
        {footer && (
          <div className="m-safe-b-sm shrink-0 border-t border-line-2 bg-paper-2 px-4 py-3" data-jk-part="footer">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
});
