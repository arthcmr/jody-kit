import {
  useCallback,
  useId,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useFocusTrap, useReturnFocus } from '../internal/focus';
import { useIsPhone } from '../internal/media';
import { useMergedRefs } from '../internal/mergeRefs';
import { useOutsidePress } from '../internal/outside';
import { usePosition, type Placement, type PositionAnchor } from '../internal/position';
import { useEvent, useIsomorphicLayoutEffect } from '../internal/useEvent';
import { BottomSheet } from './BottomSheet';
import type { InitialFocus } from './dialog';
import { useLayerEscape, useOverlayLayer } from './stack';

/** Props to spread on a custom trigger element (render-prop `trigger`). */
export interface PopoverTriggerProps {
  /** Callback ref: works on any element type. */
  ref: (el: HTMLElement | null) => void;
  id: string;
  onClick: (e: MouseEvent<HTMLElement>) => void;
  'aria-haspopup': 'dialog' | 'menu' | 'listbox' | 'true';
  'aria-expanded': boolean;
  'aria-controls'?: string;
}

/** Helpers passed to function children. */
export interface PopoverRenderApi {
  /** Closes the popover. */
  close: () => void;
}

export interface PopoverProps {
  /** Controlled open state. */
  open?: boolean;
  /** Initial state when uncontrolled. */
  defaultOpen?: boolean;
  /** Called with every requested change (trigger click, Escape, outside press). */
  onOpenChange?: (open: boolean) => void;
  /** Called when the popover asks to close (same moments as `onOpenChange(false)`). */
  onClose?: () => void;
  /** What it hangs off: an element ref or a function returning a rect. Exempt from outside-press closing. */
  anchor?: PositionAnchor;
  /** Alias of `anchor` for an element ref (older API). */
  anchorRef?: RefObject<HTMLElement | null>;
  /** Render-prop trigger: spread the props onto one focusable element. It becomes the anchor. */
  trigger?: (props: PopoverTriggerProps, state: { open: boolean }) => ReactNode;
  /** Content, or a function receiving `{ close }`. */
  children?: ReactNode | ((api: PopoverRenderApi) => ReactNode);
  /** Side and alignment (default `bottom-start`). */
  placement?: Placement;
  /** Older API: alignment under the anchor. Ignored when `placement` is set. */
  align?: 'start' | 'center' | 'end';
  /** Gap to the anchor in px (default 6). */
  offset?: number;
  /** Flip to the other side when it does not fit (default true). */
  flip?: boolean;
  /** Slide along the edge to stay on screen (default true). */
  shift?: boolean;
  /** At least as wide as the anchor. */
  matchWidth?: boolean;
  /** Below 640 px render the content in a BottomSheet instead. */
  sheetOnPhone?: boolean;
  /** Sheet heading on phones; also the accessible name unless `aria-label` is set. */
  title?: string;
  /** Role of the panel (default `dialog`; menus pass `presentation`). */
  role?: string;
  /** Panel id (default generated). */
  id?: string;
  /** Accessible name. */
  'aria-label'?: string;
  /** Id of the element naming the panel. */
  'aria-labelledby'?: string;
  /** Keep Tab inside while open (default true). Menus turn it off and close on Tab. */
  trapFocus?: boolean;
  /** Focus target on open (default: the first control when trapping focus, else leave focus alone). */
  initialFocus?: InitialFocus;
  /** Close on Escape when top (default true). */
  closeOnEscape?: boolean;
  /** Close on a pointer press outside when top (default true). */
  closeOnOutsidePress?: boolean;
  /** Close when the page scrolls or resizes, instead of following the anchor (default false). */
  closeOnScroll?: boolean;
  /** Look of the panel: `pop` is the board's floating panel (radius 14, padding 8), `plain` has no padding. */
  variant?: 'pop' | 'plain';
  /** Lowest z-index. */
  floor?: number;
  /** Extra classes for the panel. */
  className?: string;
  /** Ref to the panel element. */
  contentRef?: Ref<HTMLDivElement>;
  /** Key handler on the panel. */
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * Anchored floating panel in a portal with fixed positioning (never clipped by overflow). Flips and shifts to stay on
 * screen, closes on Escape and outside press (top layer only), returns focus on close, and can become a BottomSheet
 * on phones. Controlled (`open` + `onOpenChange`) or uncontrolled with a render-prop `trigger`.
 */
export function Popover({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onClose,
  anchor,
  anchorRef,
  trigger,
  children,
  placement,
  align,
  offset = 6,
  flip = true,
  shift = true,
  matchWidth,
  sheetOnPhone,
  title,
  role = 'dialog',
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  trapFocus = true,
  initialFocus,
  closeOnEscape = true,
  closeOnOutsidePress = true,
  closeOnScroll = false,
  variant = 'pop',
  floor,
  className,
  contentRef,
  onKeyDown,
}: PopoverProps) {
  const [open, setOpen] = useControllable({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const close = useEvent(() => {
    setOpen(false);
    onClose?.();
  }) as () => void;
  const triggerRef = useRef<HTMLElement | null>(null);
  const setTrigger = useCallback((el: HTMLElement | null) => {
    triggerRef.current = el;
  }, []);
  const genId = useId();
  const panelId = id ?? `jk-pop-${genId.replace(/:/g, '')}`;
  const triggerId = `${panelId}-trigger`;
  const phone = useIsPhone();
  const asSheet = !!sheetOnPhone && phone;
  const live = open && !asSheet;
  const anchorSource: PositionAnchor = anchor ?? anchorRef ?? triggerRef;
  const layer = useOverlayLayer(live, undefined, { floor });
  const {
    floatingRef,
    style,
    placement: used,
  } = usePosition(anchorSource, live, {
    placement: placement ?? (align ? (align === 'center' ? 'bottom' : `bottom-${align}`) : 'bottom-start'),
    offset,
    flip,
    shift,
    matchWidth,
  });
  const anchorElRef = useRef<Element | null>(null);
  anchorElRef.current = typeof anchorSource === 'function' ? null : anchorSource.current;

  useLayerEscape(layer, live && closeOnEscape, close);
  useReturnFocus(live, floatingRef);
  useFocusTrap(floatingRef, live && trapFocus, {
    initialFocus: initialFocus ?? (trapFocus ? true : false),
    isTop: layer.isTop,
  });
  useOutsidePress([floatingRef, anchorElRef], close, { active: live && closeOnOutsidePress, isTop: layer.isTop });
  useIsomorphicLayoutEffect(() => {
    if (!live || !closeOnScroll) return;
    const at = { x: window.scrollX, y: window.scrollY };
    const off = (e: Event) => {
      if (e.type === 'scroll' && e.target instanceof Node && floatingRef.current?.contains(e.target)) return;
      // The browser can fire a scroll on the document while the panel mounts and takes focus, without the page
      // having moved. That is not a reason to close what just opened.
      if (e.type === 'scroll' && e.target === document && window.scrollX === at.x && window.scrollY === at.y) return;
      close();
    };
    window.addEventListener('resize', off);
    window.addEventListener('scroll', off, true);
    return () => {
      window.removeEventListener('resize', off);
      window.removeEventListener('scroll', off, true);
    };
  }, [live, closeOnScroll]);

  const panelRef = useMergedRefs<HTMLDivElement>(floatingRef as Ref<HTMLDivElement>, contentRef);
  const content = typeof children === 'function' ? children({ close }) : children;
  const triggerEl = trigger?.(
    {
      ref: setTrigger,
      id: triggerId,
      onClick: () => setOpen(!open),
      'aria-haspopup': role === 'presentation' || role === 'menu' ? 'menu' : 'dialog',
      'aria-expanded': open,
      'aria-controls': open ? panelId : undefined,
    },
    { open },
  );

  let panel: ReactNode = null;
  if (asSheet) {
    panel = (
      <BottomSheet
        open={open}
        onClose={close}
        title={title}
        aria-label={ariaLabel}
        initialFocus={initialFocus}
        floor={floor}
      >
        <div onKeyDown={onKeyDown}>{content}</div>
      </BottomSheet>
    );
  } else if (open && typeof document !== 'undefined') {
    panel = createPortal(
      <div
        ref={panelRef}
        id={panelId}
        role={role}
        aria-label={role === 'presentation' ? undefined : (ariaLabel ?? (labelledBy ? undefined : title))}
        aria-labelledby={role === 'presentation' ? undefined : labelledBy}
        data-jk="popover"
        data-overlay="popover"
        data-jk-layer=""
        data-placement={used ?? undefined}
        onKeyDown={onKeyDown}
        style={{ ...style, zIndex: layer.zIndex }}
        className={cx(
          'jk-pop-in overflow-y-auto focus:outline-none',
          variant === 'pop' ? 'jk-pop' : 'jk-pop jk-pop-plain',
          className,
        )}
      >
        {content}
      </div>,
      document.body,
    );
  }
  return (
    <>
      {triggerEl}
      {panel}
    </>
  );
}
