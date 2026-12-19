import {
  forwardRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type RefObject,
} from 'react';
import { cx } from '../internal/cx';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';
import { Bubble, type BubbleLabels } from './Bubble';
import type { BubbleStore } from './bubbleStore';

/** Where the stack sits: the bottom or top of the window (jody-app: bottom, 92px up, right 20px), or just above an element. */
export type BubblesAnchor = 'bottom' | 'top' | HTMLElement | RefObject<HTMLElement | null>;

export interface BubblesProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The store that drives the stack. */
  store: BubbleStore;
  /** Where to place the stack. Defaults to `bottom`. With an element (or a ref to one), the stack sits above it, right edges aligned. */
  anchor?: BubblesAnchor;
  /** Space between an anchor element and the stack, in px. Defaults to 8. */
  gap?: number;
  /** Render replies as Markdown. */
  markdown?: boolean;
  /** Visible strings of each bubble. */
  labels?: Partial<BubbleLabels>;
}

function resolveEl(a: BubblesAnchor): HTMLElement | null {
  if (a === 'bottom' || a === 'top') return null;
  return 'current' in a ? a.current : a;
}

/** Measures the anchor element and keeps the result fresh on resize and scroll. */
function useAnchorStyle(anchor: BubblesAnchor, gap: number): CSSProperties | undefined {
  const [style, setStyle] = useState<CSSProperties>();
  useIsomorphicLayoutEffect(() => {
    const el = resolveEl(anchor);
    if (!el) {
      setStyle(undefined);
      return;
    }
    const measure = () => {
      const r = el.getBoundingClientRect();
      setStyle({ bottom: window.innerHeight - r.top + gap, right: Math.max(0, window.innerWidth - r.right) });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      ro?.disconnect();
    };
  }, [anchor, gap]);
  return style;
}

/** Stack of Jody reply bubbles driven by a `createBubbles()` store. Polite live region. */
export const Bubbles = forwardRef<HTMLDivElement, BubblesProps>(function Bubbles(
  { store, anchor = 'bottom', gap = 8, markdown, labels, className, style, ...rest },
  ref,
) {
  const list = useSyncExternalStore(store.subscribe, store.getBubbles, store.getBubbles);
  const pos = useAnchorStyle(anchor, gap);
  return (
    <div
      ref={ref}
      data-jk="bubbles"
      data-anchor={typeof anchor === 'string' ? anchor : 'element'}
      aria-live="polite"
      className={cx('jk-bubbles', className)}
      style={{ ...pos, ...style }}
      {...rest}
    >
      {list.map((b) => (
        <Bubble
          key={b.id}
          text={b.text}
          streaming={b.streaming}
          status={b.status}
          markdown={markdown}
          labels={labels}
          onClose={() => store.dismiss(b.id)}
        />
      ))}
    </div>
  );
});
