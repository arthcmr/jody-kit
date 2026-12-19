import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type WheelEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../internal/cx';
import { useFocusTrap, useReturnFocus } from '../internal/focus';
import { usePresence } from '../internal/presence';
import { useScrollLock } from '../internal/scrollLock';
import { useEvent } from '../internal/useEvent';
import { GlyphChevronLeft, GlyphChevronRight, GlyphX } from './_glyphs';
import { CLOSE_ATTR } from './dialog';
import { useLayerEscape, useOverlayLayer } from './stack';

/** Visible strings with English defaults. */
export interface LightboxLabels {
  /** Close button (default `Close`). */
  close?: string;
  /** Previous button (default `Previous`). */
  prev?: string;
  /** Next button (default `Next`). */
  next?: string;
  /** Hint on a fitted image (default `Show at full size`). */
  actualSize?: string;
  /** Hint on a full-size image (default `Fit to screen`). */
  fit?: string;
}

export interface LightboxProps {
  /** Shown while true. */
  open: boolean;
  /** Called on the close button, Escape and a press on the backdrop. */
  onClose: () => void;
  /** Title in the bar (also the dialog's accessible name). */
  title: string;
  /** Muted line under the title (file name, size). */
  subtitle?: ReactNode;
  /** Square badge left of the title (a file glyph). */
  icon?: ReactNode;
  /** Buttons before the close button (open in a new tab, download). Use `LightboxButton`. */
  actions?: ReactNode;
  /** Image URL. Without it, `children` is the body (video, PDF, editor). */
  src?: string;
  /** Image alternative text (default: empty, the title names the dialog). */
  alt?: string;
  /** Custom body when there is no `src`. */
  children?: ReactNode;
  /** Shows a previous button and handles ArrowLeft. */
  onPrev?: () => void;
  /** Shows a next button and handles ArrowRight. */
  onNext?: () => void;
  /** Wheel to zoom, drag to pan, double-click to reset (default false: click toggles fit and 100%, as today). */
  zoomPan?: boolean;
  /** Lowest z-index (the board's viewer sits at 90). */
  floor?: number;
  /** Visible strings. */
  labels?: LightboxLabels;
  /** Extra classes for the panel. */
  className?: string;
}

/** A square icon button for the Lightbox bar. */
export function LightboxButton({
  label,
  onClick,
  children,
}: {
  /** Accessible name and hover title. */
  label: string;
  /** Click handler. */
  onClick?: () => void;
  /** The glyph. */
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="jk-lightbox-btn tap focus-ring">
      {children}
    </button>
  );
}

const clampScale = (s: number) => Math.min(8, Math.max(1, s));

/**
 * Media viewer shell: dimmed backdrop, a rounded panel with a title bar, the media fitted to the screen. A click on
 * an image toggles fit and 100%; Escape and the backdrop close; optional previous and next. With `zoomPan` the wheel
 * zooms and dragging pans instead.
 */
export function Lightbox({
  open,
  onClose,
  title,
  subtitle,
  icon,
  actions,
  src,
  alt = '',
  children,
  onPrev,
  onNext,
  zoomPan = false,
  floor,
  labels,
  className,
}: LightboxProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [full, setFull] = useState(false);
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const { mounted, closing } = usePresence(open, 120);
  const layer = useOverlayLayer(open, undefined, { floor });
  useScrollLock(open);
  useLayerEscape(layer, open, onClose);
  useReturnFocus(open, ref);
  useFocusTrap(ref, open, { initialFocus: `[${CLOSE_ATTR}]`, isTop: layer.isTop });
  useEffect(() => {
    setFull(false);
    setView({ s: 1, x: 0, y: 0 });
  }, [src, open]);
  const onArrow = useEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || !layer.isTop()) return;
    const t = e.target as HTMLElement | null;
    if (t && t.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'ArrowLeft' && onPrev) {
      e.preventDefault();
      onPrev();
    } else if (e.key === 'ArrowRight' && onNext) {
      e.preventDefault();
      onNext();
    }
  });
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => onArrow(e);
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [open, onArrow]);
  if (!mounted || typeof document === 'undefined') return null;

  const onWheel = (e: WheelEvent) => {
    if (!zoomPan) return;
    setView((v) => {
      const s = clampScale(v.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
      return s === 1 ? { s, x: 0, y: 0 } : { ...v, s };
    });
  };
  const onDown = (e: ReactPointerEvent) => {
    if (!zoomPan || view.s === 1) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y };
  };
  const onMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    setView((v) => ({ ...v, x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py }));
  };
  const onUp = () => {
    drag.current = null;
  };

  let body: ReactNode = children;
  if (src) {
    body = zoomPan ? (
      <div
        data-jk-part="stage"
        className="min-h-0 flex-1 touch-none overflow-hidden px-6 pb-6"
        onWheel={onWheel}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={() => setView({ s: 1, x: 0, y: 0 })}
      >
        <div className="grid h-full w-full place-items-center">
          <img
            src={src}
            alt={alt}
            draggable={false}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}
            className={cx(
              'max-h-full max-w-full select-none rounded-[10px] object-contain',
              view.s > 1 ? 'cursor-grab' : 'cursor-zoom-in',
            )}
          />
        </div>
      </div>
    ) : (
      <div
        data-jk-part="stage"
        className={cx('min-h-0 flex-1 px-6 pb-6', full ? 'overflow-auto' : 'grid place-items-center overflow-hidden')}
      >
        <img
          src={src}
          alt={alt}
          title={full ? (labels?.fit ?? 'Fit to screen') : (labels?.actualSize ?? 'Show at full size')}
          onClick={() => setFull((f) => !f)}
          data-fit={full ? 'actual' : 'fit'}
          className={
            full ? 'max-w-none cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in rounded-[10px] object-contain'
          }
        />
      </div>
    );
  }

  return createPortal(
    <div
      data-overlay="lightbox"
      data-jk-layer=""
      style={{ zIndex: layer.zIndex }}
      className={cx('jk-lightbox-backdrop fixed inset-0 flex items-center justify-center', closing && 'jk-closing')}
      onPointerDown={(e) => e.target === e.currentTarget && layer.isTop() && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-jk="lightbox"
        className={cx('jk-lightbox flex h-full w-full flex-col overflow-hidden focus:outline-none', className)}
      >
        <div data-jk-part="bar" className="flex flex-none items-center gap-3 px-6 pb-3 pt-4">
          {icon && <span className="jk-lightbox-icon">{icon}</span>}
          <div className="min-w-0 flex-1">
            <b id={titleId} className="block truncate text-[17px] font-semibold text-ink">
              {title}
            </b>
            {subtitle && <span className="jk-mute block truncate text-[12.5px]">{subtitle}</span>}
          </div>
          {onPrev && (
            <LightboxButton label={labels?.prev ?? 'Previous'} onClick={onPrev}>
              <GlyphChevronLeft size={18} />
            </LightboxButton>
          )}
          {onNext && (
            <LightboxButton label={labels?.next ?? 'Next'} onClick={onNext}>
              <GlyphChevronRight size={18} />
            </LightboxButton>
          )}
          {actions}
          <button
            type="button"
            {...{ [CLOSE_ATTR]: '' }}
            onClick={onClose}
            aria-label={labels?.close ?? 'Close'}
            title={labels?.close ?? 'Close'}
            className="jk-lightbox-btn tap focus-ring"
          >
            <GlyphX size={18} />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{body}</div>
      </div>
    </div>,
    document.body,
  );
}
