import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, type HTMLAttributes } from 'react';
import { cx } from '../internal/cx';

/** Which edges fade out while there is more content past them. */
export type ScrollFade = boolean | 'top' | 'bottom' | 'both';

export interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  /** Fade the edge(s) while there is more to scroll. `true` means `bottom`, as in jody-app. Height comes from `--fade-h` (40px). */
  fade?: ScrollFade;
  /** `thin` shows a slim scrollbar, `none` hides it (the `no-scrollbar` look). Defaults to `thin`. */
  scrollbar?: 'thin' | 'none';
  /** Scroll direction. Defaults to `y`. */
  axis?: 'y' | 'x' | 'both';
  /** Accessible name. When set, the area becomes a labelled region. */
  label?: string;
}

/** Scrolling container with a thin scrollbar and optional edge fade. Keyboard focusable so it can be scrolled with the arrow keys. */
export const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(function ScrollArea(
  { fade = false, scrollbar = 'thin', axis = 'y', label, className, onScroll, children, tabIndex = 0, ...rest },
  ref,
) {
  const el = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => el.current as HTMLDivElement);
  const [edge, setEdge] = useState({ top: false, bottom: false });
  const mode = fade === true ? 'bottom' : fade === false ? null : fade;

  const measure = useCallback(() => {
    const n = el.current;
    if (!n) return;
    const room = n.clientHeight > 48;
    const top = room && n.scrollTop > 2;
    const bottom = room && n.scrollHeight - n.clientHeight - n.scrollTop > 2;
    setEdge((p) => (p.top === top && p.bottom === bottom ? p : { top, bottom }));
  }, []);

  useEffect(() => {
    if (!mode) return;
    measure();
    const n = el.current;
    if (!n || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(n);
    for (const c of Array.from(n.children)) ro.observe(c);
    return () => ro.disconnect();
  }, [mode, measure, children]);

  const top = (mode === 'top' || mode === 'both') && edge.top;
  const bottom = (mode === 'bottom' || mode === 'both') && edge.bottom;
  return (
    <div
      ref={el}
      data-jk="scroll-area"
      data-scroll=""
      data-axis={axis}
      data-bar={scrollbar}
      data-fade={mode ? '' : undefined}
      data-more-top={top ? '' : undefined}
      data-more-bottom={bottom ? '' : undefined}
      role={label ? 'region' : undefined}
      aria-label={label}
      tabIndex={tabIndex}
      onScroll={(e) => {
        if (mode) measure();
        onScroll?.(e);
      }}
      className={cx('jk-scroll focus-ring', className)}
      {...rest}
    >
      {children}
    </div>
  );
});
