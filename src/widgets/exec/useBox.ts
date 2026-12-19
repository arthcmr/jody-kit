import { useRef, useState, type RefObject } from 'react';
import { useIsomorphicLayoutEffect } from '../../internal/useEvent';

/** Width and height of an element's content box in px, or null before it has been measured (tests, the server). */
export interface Box {
  w: number;
  h: number;
}

/**
 * Measures an element and follows its size (ResizeObserver). Displays use it for the two things CSS cannot give an
 * SVG drawn in px: a chart that fills the height its card gives it, and a trend line that spans the width of the body.
 * Returns the ref to attach and the last measured box.
 */
export function useBox<T extends HTMLElement>(): [RefObject<T>, Box | null] {
  const ref = useRef<T>(null);
  const [box, setBox] = useState<Box | null>(null);
  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = (w: number, h: number) => {
      const next = { w: Math.floor(w), h: Math.floor(h) };
      if (next.w <= 0 && next.h <= 0) return;
      setBox((cur) => (cur && cur.w === next.w && cur.h === next.h ? cur : next));
    };
    const r = el.getBoundingClientRect();
    read(r.width, r.height);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const e = entries[entries.length - 1];
      if (e) read(e.contentRect.width, e.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}
