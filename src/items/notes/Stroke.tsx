import { forwardRef, type SVGAttributes } from 'react';
import { pathOf } from '../../board/core/geometry/path';
import { cx } from '../../internal/cx';
import type { StrokeItem } from './types';

export interface StrokeProps extends Omit<SVGAttributes<SVGSVGElement>, 'children'> {
  /** The stroke item: `data.points` relative to its x, y. */
  item: StrokeItem;
}

/**
 * A pen stroke (port of items/Stroke.jsx): quadratic midpoint smoothing through the points (core `pathOf`), round caps,
 * a 16 px invisible hit stroke. No color: the theme ink, so a drawing stays readable in dark mode.
 */
export const Stroke = forwardRef<SVGSVGElement, StrokeProps>(function Stroke({ item, className, ...rest }, ref) {
  const d = pathOf(item.data.points);
  return (
    <svg
      ref={ref}
      data-jk="stroke"
      width={item.w}
      height={item.h}
      className={cx('overflow-visible text-ink', className)}
      aria-hidden
      {...rest}
    >
      <path
        d={d}
        fill="none"
        stroke="transparent"
        strokeWidth={16}
        strokeLinecap="round"
        style={{ pointerEvents: 'stroke' }}
      />
      <path
        data-jk-part="ink"
        d={d}
        fill="none"
        stroke={item.data.color || 'currentColor'}
        strokeWidth={item.data.width || 3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
});
