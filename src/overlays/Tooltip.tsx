import {
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../internal/cx';
import { useStableId } from '../internal/id';
import { usePosition, type Placement } from '../internal/position';
import { useNextLayerZ } from './stack';

type TriggerProps = {
  'aria-describedby'?: string;
  onMouseEnter?: (e: MouseEvent) => void;
  onMouseLeave?: (e: MouseEvent) => void;
  onFocus?: (e: FocusEvent) => void;
  onBlur?: (e: FocusEvent) => void;
};

export interface TooltipProps {
  /** Tooltip text. Short; no interactive content. */
  content: ReactNode;
  /** One focusable element that the tooltip describes. */
  children: ReactElement;
  /** Side and alignment (default `top`). */
  placement?: Placement;
  /** Delay before showing on hover, in ms (default 400). Focus shows it at once. */
  delay?: number;
  /** Gap to the trigger (default 6). */
  offset?: number;
  /** Never show. */
  disabled?: boolean;
  /** Controlled visibility. */
  open?: boolean;
  /** Extra classes for the bubble. */
  className?: string;
}

/**
 * Hover and focus tooltip linked by `aria-describedby`. Floats above every overlay without joining the stack, so it
 * never takes Escape or Tab from a dialog. Escape hides it first (WCAG 1.4.13): the key is consumed, the dialog
 * under it stays open.
 */
export function Tooltip({
  content,
  children,
  placement = 'top',
  delay = 400,
  offset = 6,
  disabled,
  open: openProp,
  className,
}: TooltipProps) {
  const [shown, setShown] = useState(false);
  const id = useStableId(undefined, 'jk-tip');
  const anchor = useRef<HTMLElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = !disabled && (openProp ?? shown) && content != null && content !== '';
  const z = useNextLayerZ();
  const { floatingRef, style } = usePosition(anchor, open, { placement, offset });
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clear, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      setShown(false);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open]);

  if (!isValidElement<TriggerProps>(children)) return children;
  const own = children.props;
  const trigger = cloneElement(children as ReactElement<TriggerProps & { ref?: unknown }>, {
    'aria-describedby': cx(own['aria-describedby'], open && id) || undefined,
    onMouseEnter: (e: MouseEvent) => {
      own.onMouseEnter?.(e);
      anchor.current = e.currentTarget as HTMLElement;
      clear();
      timer.current = setTimeout(() => setShown(true), delay);
    },
    onMouseLeave: (e: MouseEvent) => {
      own.onMouseLeave?.(e);
      clear();
      setShown(false);
    },
    onFocus: (e: FocusEvent) => {
      own.onFocus?.(e);
      anchor.current = e.currentTarget as HTMLElement;
      clear();
      setShown(true);
    },
    onBlur: (e: FocusEvent) => {
      own.onBlur?.(e);
      clear();
      setShown(false);
    },
  });
  return (
    <>
      {trigger}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={floatingRef as Ref<HTMLDivElement>}
            id={id}
            role="tooltip"
            data-jk="tooltip"
            style={{ ...style, zIndex: z + 5 }}
            className={cx('jk-tooltip', className)}
          >
            {content}
          </div>,
          document.body,
        )}
    </>
  );
}
