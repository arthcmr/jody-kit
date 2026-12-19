import { forwardRef, useId, useRef, type HTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../internal/cx';
import { useFocusTrap, useReturnFocus } from '../internal/focus';
import { useIsPhone } from '../internal/media';
import { useMergedRefs } from '../internal/mergeRefs';
import { usePresence } from '../internal/presence';
import { useScrollLock } from '../internal/scrollLock';
import { useSwipeDismiss } from '../internal/swipe';
import { GlyphX } from './_glyphs';
import { CLOSE_ATTR, SCROLL_ATTR, useInitialFocusTarget, useScrollableRegion, type InitialFocus } from './dialog';
import { useLayerEscape, useOverlayLayer } from './stack';

/** Preset widths. `width` (a Tailwind max-w class) wins when both are given. */
export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

/** Visible strings. */
export interface ModalLabels {
  /** Close button name (default `Close`). */
  close?: string;
}

export interface ModalProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Shown while true. */
  open: boolean;
  /** Called on the close button, Escape, a backdrop click and a swipe down on phones. */
  onClose: () => void;
  /** Heading, also the accessible name. Without one pass `aria-label`. */
  title?: ReactNode;
  /** Secondary line under the title, linked by `aria-describedby`. */
  subtitle?: ReactNode;
  /** Body content (scrolls). */
  children?: ReactNode;
  /** Pinned below the body; buttons are right aligned. */
  footer?: ReactNode;
  /** Preset width: sm 448, md 512, lg 672 (default), xl 896 px. */
  size?: ModalSize;
  /** Tailwind max-width class of the dialog, as in the old API (default `max-w-2xl`). */
  width?: string;
  /** What to focus on open: a ref, element, selector, or false. Default `[data-autofocus]`, else the first control. */
  initialFocus?: InitialFocus;
  /** Close on a click on the dimmed backdrop, only when this is the top layer (default true). */
  closeOnBackdrop?: boolean;
  /** Close on Escape, only when this is the top layer (default true). */
  closeOnEscape?: boolean;
  /** Lowest z-index of this dialog (for dialogs above app chrome). */
  floor?: number;
  /** Hide the close button in the header. */
  hideClose?: boolean;
  /** Classes for the scrolling body. */
  bodyClassName?: string;
  /** Extra classes for the dialog panel. */
  className?: string;
  /** Visible strings. */
  labels?: ModalLabels;
}

const FADE_MS = 75;
const SIZES: Record<ModalSize, string> = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

/**
 * Centered dialog from 640 px up and a bottom sheet below (swipe the header down to close, footer pinned). Focus is
 * trapped and returns to the trigger on close. Opened above another overlay it stacks over it and owns Escape, Tab
 * and backdrop clicks until it closes.
 */
export const Modal = forwardRef<HTMLDivElement, ModalProps>(function Modal(
  {
    open,
    onClose,
    title,
    subtitle,
    children,
    footer,
    size,
    width,
    initialFocus,
    closeOnBackdrop = true,
    closeOnEscape = true,
    floor,
    hideClose,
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
  const subtitleId = useId();
  const phone = useIsPhone();
  const swipe = useSwipeDismiss(ref, onClose, 'down');
  const { mounted, closing } = usePresence(open, FADE_MS);
  const layer = useOverlayLayer(open, undefined, { floor });
  useScrollLock(open);
  useLayerEscape(layer, open && closeOnEscape, onClose);
  useReturnFocus(open, ref);
  const target = useInitialFocusTarget(ref, initialFocus, { phone });
  useFocusTrap(ref, open, { initialFocus: target, isTop: layer.isTop });
  const [bodyRef, bodyTab] = useScrollableRegion();
  const panelRef = useMergedRefs(ref, forwarded);
  if (!mounted || typeof document === 'undefined') return null;
  const maxW = width ?? (size ? SIZES[size] : 'max-w-2xl');
  return createPortal(
    <div
      data-overlay="modal"
      data-jk-layer=""
      style={{ zIndex: layer.zIndex }}
      className={cx(
        'jk-backdrop m-overlay m-fade-in modal-fade-in fixed inset-0 flex items-end justify-center p-0 sm:items-center sm:p-6',
        closing && 'modal-closing',
      )}
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget && layer.isTop()) onClose();
      }}
    >
      <div
        {...rest}
        ref={panelRef}
        data-jk="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        aria-describedby={rest['aria-describedby'] ?? (subtitle ? subtitleId : undefined)}
        className={cx(
          'jk-modal m-sheet m-sheet-in flex max-h-[100dvh] w-full flex-col focus:outline-none sm:max-h-[92vh]',
          maxW,
          className,
        )}
      >
        <header
          {...(phone ? swipe : {})}
          data-jk-part="header"
          className="relative flex items-center justify-between gap-3 border-b border-line-2 px-5 py-4 phone:pb-3 phone:pt-5 sm:px-6"
        >
          <span
            className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line sm:hidden"
            aria-hidden="true"
          />
          <div className="min-w-0">
            {title && (
              <h2 id={titleId} className="truncate text-base font-semibold text-ink">
                {title}
              </h2>
            )}
            {subtitle && (
              <p id={subtitleId} className="mt-0.5 text-sm text-ink-3">
                {subtitle}
              </p>
            )}
          </div>
          {!hideClose && (
            <button
              type="button"
              {...{ [CLOSE_ATTR]: '' }}
              data-jk-part="close"
              onClick={onClose}
              className="tap focus-ring -mr-1.5 shrink-0 rounded-lg p-1.5 text-ink-3 hover:bg-paper-3 hover:text-ink"
              aria-label={labels?.close ?? 'Close'}
            >
              <GlyphX size={16} />
            </button>
          )}
        </header>
        <div
          ref={bodyRef}
          tabIndex={bodyTab}
          {...{ [SCROLL_ATTR]: '' }}
          data-jk-part="body"
          className={cx(
            'min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6',
            !footer && 'm-safe-b',
            bodyClassName,
          )}
        >
          {children}
        </div>
        {footer && (
          <footer
            data-jk-part="footer"
            className="jk-modal-foot m-safe-b-sm flex flex-wrap items-center justify-end gap-2 border-t border-line-2 bg-paper-2 px-5 py-4 phone:py-3 sm:px-6"
          >
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
});

/** Alias of Modal. */
export const Dialog = Modal;
/** Props of Dialog (same as Modal). */
export type DialogProps = ModalProps;
