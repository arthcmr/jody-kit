import type { SVGAttributes } from 'react';
import { cx } from '../internal/cx';

export interface SparklineProps extends Omit<SVGAttributes<SVGSVGElement>, 'values' | 'width' | 'height'> {
  /** Values, oldest first. Fewer than two draw nothing. */
  values: readonly number[] | null | undefined;
  /** Width in px. Default 64. */
  width?: number;
  /** Height in px. Default 20. */
  height?: number;
  /** Line colour. Default `var(--viz-1)`. */
  color?: string;
  /** Line width. Default 1.5. */
  strokeWidth?: number;
  /** Accessible name. Without it the sparkline is decorative (`aria-hidden`), as in the app. */
  label?: string;
}

/**
 * Tiny trend line. Port of VizCard `Spark`: a 64 by 20 polyline, `x = i / (n - 1) * W`, `y = H - (v - min) / (max - min || 1)
 * * (H - 2) - 1`, round joins, no end dot.
 */
export function Sparkline({
  values,
  width = 64,
  height = 20,
  color = 'var(--viz-1)',
  strokeWidth = 1.5,
  label,
  className,
  ...rest
}: SparklineProps) {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map(
    (v, i) => `${(i / (values.length - 1)) * width},${height - ((v - min) / (max - min || 1)) * (height - 2) - 1}`,
  );
  return (
    <svg
      data-jk="sparkline"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      className={cx('flex-none overflow-visible', className)}
      {...rest}
    >
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
