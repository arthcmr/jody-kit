import { forwardRef, type CSSProperties, type HTMLAttributes } from 'react';
import { cx } from '../internal/cx';

/** `text` is a 14px line, `block` a tile, `circle` a round placeholder. */
export type SkeletonShape = 'text' | 'block' | 'circle';

export interface SkeletonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Placeholder shape. Defaults to `text`. */
  shape?: SkeletonShape;
  /** Width: a number is px, a string is any CSS length. */
  width?: number | string;
  /** Height: a number is px, a string is any CSS length. */
  height?: number | string;
  /** Number of stacked text lines (shape `text` only). Widths vary like jody-app (78, 92, 64, 84 percent). */
  lines?: number;
  /** Accessible name; when set the skeleton is announced as a loading status. */
  label?: string;
}

const LINE_WIDTHS = [78, 92, 64, 84];
const size = (v: number | string | undefined) => (typeof v === 'number' ? `${v}px` : v);

/** Shimmering loading placeholder (jody-app `.skeleton`). Decorative unless `label` is set. */
export const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(function Skeleton(
  { shape = 'text', width, height, lines = 1, label, className, style, ...rest },
  ref,
) {
  const common = {
    'data-jk': 'skeleton',
    role: label ? 'status' : undefined,
    'aria-label': label,
    'aria-hidden': label ? undefined : (true as const),
  };
  const box: CSSProperties = { width: size(width), height: size(height), ...style };
  if (shape === 'text' && lines > 1) {
    return (
      <div ref={ref} {...common} className={cx('flex flex-col gap-2', className)} {...rest}>
        {Array.from({ length: lines }, (_, i) => (
          <span
            key={i}
            data-jk-part="line"
            data-shape="text"
            className="jk-skeleton"
            style={{
              width: width != null ? size(width) : `${LINE_WIDTHS[i % LINE_WIDTHS.length]}%`,
              height: size(height),
            }}
          />
        ))}
      </div>
    );
  }
  return (
    <div ref={ref} {...common} data-shape={shape} className={cx('jk-skeleton', className)} style={box} {...rest} />
  );
});
