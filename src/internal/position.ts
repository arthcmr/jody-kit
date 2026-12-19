// Anchored positioning with no dependency: placement on a side of the anchor, flip to the other side when it does
// not fit, shift along the edge to stay on screen, an offset gap and a viewport margin. `computePosition` is pure;
// `usePosition` measures, applies and follows the anchor on scroll, resize and content size changes.
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MutableRefObject,
  type RefObject,
} from 'react';

/** Side of the anchor the floating element sits on. */
export type Side = 'top' | 'bottom' | 'left' | 'right';
/** Alignment along that side. */
export type Align = 'start' | 'center' | 'end';
/** `bottom-start`, `top`, `right-end` ... */
export type Placement = Side | `${Side}-start` | `${Side}-end`;

/** A rectangle in viewport coordinates (getBoundingClientRect). */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ComputePositionInput {
  /** Anchor rectangle in viewport coordinates. A zero-size rect is a point (context menus). */
  anchor: Rect;
  /** Floating element size; zero height means "not measured yet". */
  size: { width: number; height: number };
  viewport: { width: number; height: number };
  /** Default `bottom-start`. */
  placement?: Placement;
  /** Gap between anchor and floating element (default 6). */
  offset?: number;
  /** Distance kept to the viewport edges (default 8). */
  margin?: number;
  /** Move to the opposite side when it does not fit and the other side has more room (default true). */
  flip?: boolean;
  /** Slide along the edge to stay inside the viewport (default true). */
  shift?: boolean;
}

export interface PositionResult {
  left: number;
  top: number;
  /** The placement actually used, after flips. */
  placement: Placement;
  side: Side;
  align: Align;
  /** Room on the chosen side; the floating element should scroll beyond it. */
  maxHeight: number;
}

const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

/** Splits `bottom-start` into side and alignment. */
export function parsePlacement(p: Placement): { side: Side; align: Align } {
  const [side, align] = p.split('-') as [Side, Align | undefined];
  return { side, align: align ?? 'center' };
}

const toPlacement = (side: Side, align: Align): Placement => (align === 'center' ? side : `${side}-${align}`);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

/** Pure placement math (unit tested). */
export function computePosition({
  anchor,
  size,
  viewport,
  placement = 'bottom-start',
  offset = 6,
  margin = 8,
  flip = true,
  shift = true,
}: ComputePositionInput): PositionResult {
  const { width: w, height: h } = size;
  const { width: vw, height: vh } = viewport;
  let { side, align } = parsePlacement(placement);
  const room = (s: Side) =>
    s === 'bottom'
      ? vh - anchor.bottom - offset - margin
      : s === 'top'
        ? anchor.top - offset - margin
        : s === 'right'
          ? vw - anchor.right - offset - margin
          : anchor.left - offset - margin;
  const need = side === 'top' || side === 'bottom' ? h : w;
  if (flip && need > 0 && need > room(side) && room(OPPOSITE[side]) > room(side)) side = OPPOSITE[side];
  const vertical = side === 'top' || side === 'bottom';
  const maxHeight = Math.max(0, vertical ? room(side) : vh - margin * 2);
  const shownH = h > 0 ? Math.min(h, maxHeight) : 0;

  let left: number;
  let top: number;
  if (vertical) {
    top = side === 'bottom' ? anchor.bottom + offset : Math.max(margin, anchor.top - offset - shownH);
    const leftFor = (a: Align) =>
      a === 'start' ? anchor.left : a === 'end' ? anchor.right - w : (anchor.left + anchor.right) / 2 - w / 2;
    left = leftFor(align);
    if (flip) {
      if (align === 'start' && left + w > vw - margin && anchor.right - w >= margin) left = leftFor((align = 'end'));
      else if (align === 'end' && left < margin && anchor.left + w <= vw - margin) left = leftFor((align = 'start'));
    }
    if (shift) left = clamp(left, margin, Math.max(margin, vw - w - margin));
  } else {
    left = side === 'right' ? anchor.right + offset : anchor.left - offset - w;
    const topFor = (a: Align) =>
      a === 'start' ? anchor.top : a === 'end' ? anchor.bottom - shownH : (anchor.top + anchor.bottom) / 2 - shownH / 2;
    top = topFor(align);
    if (shift) {
      top = clamp(top, margin, Math.max(margin, vh - shownH - margin));
      left = clamp(left, margin, Math.max(margin, vw - w - margin));
    }
  }
  return { left, top, placement: toPlacement(side, align), side, align, maxHeight };
}

/** What a floating element hangs off: an element ref, or a function returning a rect (a point, a selection). */
export type PositionAnchor = RefObject<Element | null> | (() => Rect | null);

export interface UsePositionOptions {
  placement?: Placement;
  offset?: number;
  margin?: number;
  flip?: boolean;
  shift?: boolean;
  /** At least as wide as the anchor (select-like popovers). */
  matchWidth?: boolean;
}

export interface UsePositionResult {
  /** Attach to the floating element. It must use `style` (position fixed). */
  floatingRef: MutableRefObject<HTMLElement | null>;
  style: CSSProperties;
  /** Placement after flips; null until measured. */
  placement: Placement | null;
  /** Measure and place again (called for you on open, resize, scroll and size changes). */
  update: () => void;
}

const OFFSCREEN = -9999;

function anchorRect(anchor: PositionAnchor): Rect | null {
  if (typeof anchor === 'function') return anchor();
  return anchor.current?.getBoundingClientRect() ?? null;
}

/** Fixed-position placement of a floating element next to its anchor, following it while the page scrolls. */
export function usePosition(anchor: PositionAnchor, open: boolean, opts: UsePositionOptions = {}): UsePositionResult {
  const { placement = 'bottom-start', offset = 6, margin = 8, flip = true, shift = true, matchWidth = false } = opts;
  const floatingRef = useRef<HTMLElement | null>(null);
  const anchorRef = useRef(anchor);
  anchorRef.current = anchor;
  const [pos, setPos] = useState<(PositionResult & { minWidth?: number }) | null>(null);

  const update = useCallback(() => {
    const a = anchorRect(anchorRef.current);
    const el = floatingRef.current;
    if (!a || !el) return;
    const r = computePosition({
      anchor: a,
      size: { width: el.offsetWidth, height: el.offsetHeight },
      viewport: { width: document.documentElement.clientWidth || window.innerWidth, height: window.innerHeight },
      placement,
      offset,
      margin,
      flip,
      shift,
    });
    const next = { ...r, minWidth: matchWidth ? a.right - a.left : undefined };
    setPos((prev) =>
      prev &&
      prev.left === next.left &&
      prev.top === next.top &&
      prev.placement === next.placement &&
      prev.maxHeight === next.maxHeight &&
      prev.minWidth === next.minWidth
        ? prev
        : next,
    );
  }, [placement, offset, margin, flip, shift, matchWidth]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    update();
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(update) : 0;
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && floatingRef.current?.contains(e.target)) return;
      update();
    };
    window.addEventListener('resize', update);
    window.addEventListener('scroll', onScroll, true);
    const ro = typeof ResizeObserver !== 'undefined' && floatingRef.current ? new ResizeObserver(() => update()) : null;
    if (ro && floatingRef.current) ro.observe(floatingRef.current);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', onScroll, true);
      ro?.disconnect();
    };
  }, [open, update]);

  const style: CSSProperties = {
    position: 'fixed',
    left: pos?.left ?? OFFSCREEN,
    top: pos?.top ?? OFFSCREEN,
    maxHeight: pos ? pos.maxHeight : `calc(100vh - ${margin * 2}px)`,
    minWidth: pos?.minWidth,
  };
  return { floatingRef, style, placement: pos?.placement ?? null, update };
}
