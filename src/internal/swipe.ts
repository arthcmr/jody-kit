import { useRef, type RefObject, type TouchEvent as ReactTouchEvent } from 'react';

/** Direction a panel is dragged to dismiss it. */
export type SwipeDirection = 'down' | 'left' | 'right';

export interface SwipeHandlers {
  onTouchStart: (e: ReactTouchEvent) => void;
  onTouchMove: (e: ReactTouchEvent) => void;
  onTouchEnd: () => void;
}

/** Distance in px past which a release dismisses. */
export const SWIPE_DISMISS_PX = 80;

/**
 * Drag a panel in `dir` to dismiss it. Returns touch handlers for the drag handle. The gesture only engages once the
 * finger clearly moves along the dismiss axis, so taps and cross-axis scrolling behave normally.
 */
export function useSwipeDismiss(
  panelRef: RefObject<HTMLElement | null>,
  onDismiss?: () => void,
  dir: SwipeDirection = 'down',
): SwipeHandlers {
  const st = useRef<{ x: number; y: number; d: number; lock: boolean | null } | null>(null);
  const vertical = dir === 'down';
  const sign = dir === 'left' ? -1 : 1;
  const transform = (d: number | string) =>
    vertical
      ? `translateY(${typeof d === 'number' ? `${d}px` : d})`
      : `translateX(${typeof d === 'number' ? `${d * sign}px` : d})`;
  return {
    onTouchStart: (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      st.current = { x: t.clientX, y: t.clientY, d: 0, lock: null };
    },
    onTouchMove: (e) => {
      const s = st.current;
      const el = panelRef.current;
      if (!s || !el) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (s.lock == null && Math.abs(dx) + Math.abs(dy) > 8)
        s.lock = vertical ? Math.abs(dy) > Math.abs(dx) : Math.abs(dx) > Math.abs(dy);
      if (!s.lock) return;
      s.d = Math.max(0, (vertical ? dy : dx) * sign);
      el.style.transition = 'none';
      el.style.transform = transform(s.d);
    },
    onTouchEnd: () => {
      const s = st.current;
      const el = panelRef.current;
      st.current = null;
      if (!s || !el || !s.lock) return;
      el.style.transition = 'transform 160ms ease-out';
      if (s.d > SWIPE_DISMISS_PX) {
        el.style.transform = transform(dir === 'left' ? '-100%' : '100%');
        setTimeout(() => {
          onDismiss?.();
          // Reset in case the owner keeps the panel open (an unsaved-changes prompt).
          setTimeout(() => {
            el.style.transform = '';
            el.style.transition = '';
          }, 0);
        }, 150);
      } else {
        el.style.transform = '';
        setTimeout(() => {
          el.style.transition = '';
        }, 170);
      }
    },
  };
}
