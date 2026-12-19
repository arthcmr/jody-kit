import {
  forwardRef,
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
} from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { JodyIcon } from '../icons';
import { cx } from '../internal/cx';
import { motionMs } from '../internal/motion';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';
import { useSwipeDismiss } from '../internal/swipe';
import { defaultToaster, type ToastItem, type Toaster as ToasterStore, type ToastTone } from './toastQueue';

/** Where the stack sits. `bottom-center` is jody-app's (100px above the bottom edge). */
export type ToasterPlacement =
  'bottom-center' | 'bottom-left' | 'bottom-right' | 'top-center' | 'top-left' | 'top-right';

/** Visible strings. */
export interface ToasterLabels {
  /** Accessible name of the stack. */
  region: string;
  /** Accessible name of each close button. */
  dismiss: string;
}

const DEFAULT_LABELS: ToasterLabels = { region: 'Notifications', dismiss: 'Dismiss' };

/** Leave animation length in ms (matches toast.css). */
const LEAVE_MS = 160;

export interface ToasterProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The queue to render. Defaults to the module-level queue behind `toast()`. */
  toaster?: ToasterStore;
  /** Where the stack sits. Defaults to `bottom-center`. */
  placement?: ToasterPlacement;
  /** Toasts visible at once, the rest wait their turn. Defaults to 3. */
  max?: number;
  /** Distance from the screen edge (px number or CSS length). Defaults to 100px at the bottom, 16px at the top. */
  offset?: number | string;
  /** Visible strings. */
  labels?: Partial<ToasterLabels>;
}

interface Row {
  item: ToastItem;
  closing: boolean;
}

/** Keeps toasts that just left on screen for the leave animation. */
function useRows(items: readonly ToastItem[]): Row[] {
  const [rows, setRows] = useState<Row[]>(() => items.map((item) => ({ item, closing: false })));
  useIsomorphicLayoutEffect(() => {
    const ms = motionMs(LEAVE_MS);
    setRows((prev) => {
      const byId = new Map(items.map((i) => [i.id, i]));
      const kept: Row[] = [];
      for (const r of prev) {
        const now = byId.get(r.item.id);
        if (now) {
          kept.push({ item: now, closing: false });
          byId.delete(r.item.id);
        } else if (ms > 0) kept.push({ item: r.item, closing: true });
      }
      for (const item of byId.values()) kept.push({ item, closing: false });
      return kept;
    });
  }, [items]);
  const hasClosing = rows.some((r) => r.closing);
  useIsomorphicLayoutEffect(() => {
    if (!hasClosing) return;
    const t = setTimeout(() => setRows((prev) => prev.filter((r) => !r.closing)), motionMs(LEAVE_MS));
    return () => clearTimeout(t);
  }, [hasClosing, rows]);
  return rows;
}

const GLYPHS: Partial<Record<ToastTone, typeof Info>> = { success: CircleCheck, error: CircleAlert, info: Info };

interface ToastViewProps {
  item: ToastItem;
  closing: boolean;
  toaster: ToasterStore;
  dismissLabel: string;
}

function ToastView({ item, closing, toaster, dismissLabel }: ToastViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const swipe = useSwipeDismiss(ref, () => toaster.dismiss(item.id), 'down');
  const Glyph = GLYPHS[item.tone];
  const lead = item.icon ?? (Glyph ? <Glyph size={18} aria-hidden="true" /> : <JodyIcon size={20} onDark alt="" />);
  const { action } = item;
  return (
    <div
      ref={ref}
      data-jk="toast"
      data-tone={item.tone}
      data-closing={closing ? '' : undefined}
      role={item.tone === 'error' ? 'alert' : undefined}
      aria-hidden={closing ? true : undefined}
      className="jk-toast"
      {...swipe}
    >
      <span className="jk-toast-glyph" data-jk-part="glyph" aria-hidden={item.icon ? undefined : true}>
        {lead}
      </span>
      <div className="jk-toast-text" data-jk-part="text">
        <div className="jk-toast-title" data-jk-part="title">
          {item.title}
        </div>
        {item.body != null && item.body !== false && (
          <div className="jk-toast-body" data-jk-part="body">
            {item.body}
          </div>
        )}
      </div>
      {action && (
        <button
          type="button"
          className="jk-toast-action tap focus-ring"
          data-jk-part="action"
          disabled={closing}
          onClick={() => {
            toaster.dismiss(item.id);
            action.onClick();
          }}
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        className="jk-toast-close tap focus-ring"
        data-jk-part="close"
        aria-label={dismissLabel}
        disabled={closing}
        onClick={() => toaster.dismiss(item.id)}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Renders a toast queue. Defaults to jody-app's look and place: dark pills at the bottom center, 100px up. Timers pause
 * while the pointer is over the stack or focus is inside it. Esc, with focus inside, dismisses the newest toast. Swipe a
 * toast down on touch to dismiss it. Error toasts are announced assertively, the rest politely.
 */
export const Toaster = forwardRef<HTMLDivElement, ToasterProps>(function Toaster(
  {
    toaster = defaultToaster,
    placement = 'bottom-center',
    max = 3,
    offset,
    labels,
    className,
    style,
    onKeyDown,
    ...rest
  },
  ref,
) {
  const l = { ...DEFAULT_LABELS, ...labels };
  const items = useSyncExternalStore(toaster.subscribe, toaster.getToasts, toaster.getToasts);
  useIsomorphicLayoutEffect(() => {
    toaster.setMax(max);
  }, [toaster, max]);
  const rows = useRows(items);

  const hold = useRef({ hover: false, focus: false });
  const sync = useCallback(() => {
    if (hold.current.hover || hold.current.focus) toaster.pause();
    else toaster.resume();
  }, [toaster]);
  useIsomorphicLayoutEffect(() => () => toaster.resume(), [toaster]);

  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.key !== 'Escape') return;
    const newest = items[items.length - 1];
    if (!newest) return;
    e.preventDefault();
    toaster.dismiss(newest.id);
  };

  const vars =
    offset == null
      ? style
      : ({ '--jk-toast-offset': typeof offset === 'number' ? `${offset}px` : offset, ...style } as CSSProperties);
  return (
    <div
      ref={ref}
      data-jk="toaster"
      data-placement={placement}
      role="status"
      aria-live="polite"
      aria-relevant="additions"
      aria-label={l.region}
      className={cx('jk-toasts', className)}
      style={vars}
      onKeyDown={handleKey}
      onMouseEnter={() => {
        hold.current.hover = true;
        sync();
      }}
      onMouseLeave={() => {
        hold.current.hover = false;
        sync();
      }}
      onFocus={() => {
        hold.current.focus = true;
        sync();
      }}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        hold.current.focus = false;
        sync();
      }}
      {...rest}
    >
      {rows.map((r) => (
        <ToastView key={r.item.id} item={r.item} closing={r.closing} toaster={toaster} dismissLabel={l.dismiss} />
      ))}
    </div>
  );
});
