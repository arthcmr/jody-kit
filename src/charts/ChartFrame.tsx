import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { useIsomorphicLayoutEffect } from '../internal/useEvent';
import { Skeleton } from '../primitives/Skeleton';
import { resolveLabels, type ChartLabels } from './labels';

export interface ChartFrameProps {
  /** Accessible name of the chart (the drawing gets it as `aria-label`, with a summary). */
  label: string;
  /** Visible caption above the chart. */
  title?: ReactNode;
  /** Pixel width of the chart. Without it the frame measures itself with a ResizeObserver. */
  width?: number;
  /** Width to draw at when nothing can be measured (server, tests). Default 568, the app's chart width. */
  fallbackWidth?: number;
  /** Height of the loading and empty states, in px. */
  stateHeight?: number;
  /** Show the loading state. */
  loading?: boolean;
  /** Show the empty state. */
  empty?: boolean;
  labels?: Partial<ChartLabels>;
  /** Rendered under the chart (a legend). */
  legend?: ReactNode;
  /** Rendered last (the data table). */
  table?: ReactNode;
  className?: string;
  style?: CSSProperties;
  'data-jk'?: string;
  /** Draws the chart at the given width. */
  children: (width: number) => ReactNode;
}

/**
 * Shared chrome of every chart: a `<figure>` with a caption, responsive width, loading and empty states, a legend slot and
 * the data table slot. Width comes from `width`, else from a ResizeObserver on the figure.
 */
export function ChartFrame({
  label,
  title,
  width,
  fallbackWidth = 568,
  stateHeight = 168,
  loading,
  empty,
  labels,
  legend,
  table,
  className,
  style,
  'data-jk': dataJk = 'chart-frame',
  children,
}: ChartFrameProps) {
  const ref = useRef<HTMLElement>(null);
  const [measured, setMeasured] = useState<number | null>(null);
  const l = resolveLabels(labels);
  useIsomorphicLayoutEffect(() => {
    if (width !== undefined) return;
    const el = ref.current;
    if (!el) return;
    const read = (w: number) => {
      const next = Math.floor(w);
      if (next > 0) setMeasured((cur) => (cur === next ? cur : next));
    };
    read(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const e = entries[entries.length - 1];
      if (e) read(e.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  const w = Math.max(1, Math.floor(width ?? measured ?? fallbackWidth));
  const state = loading ? 'loading' : empty ? 'empty' : 'ready';
  return (
    <figure
      ref={ref}
      data-jk={dataJk}
      data-state={state}
      aria-busy={loading || undefined}
      className={cx('jk-chart', className)}
      style={style}
    >
      {title && <figcaption className="mb-1.5 text-[13px] font-semibold text-ink">{title}</figcaption>}
      {state === 'loading' ? (
        <div role="img" aria-label={`${label}: ${l.loading}`} data-jk-part="loading">
          <Skeleton shape="block" width="100%" height={stateHeight} style={{ borderRadius: 10 }} />
        </div>
      ) : state === 'empty' ? (
        <div
          role="img"
          aria-label={`${label}: ${l.empty}`}
          data-jk-part="empty"
          className="jk-chart-state"
          style={{ height: stateHeight, border: '1px dashed var(--pline)' }}
        >
          {l.empty}
        </div>
      ) : (
        children(w)
      )}
      {state === 'ready' && legend}
      {table}
    </figure>
  );
}
