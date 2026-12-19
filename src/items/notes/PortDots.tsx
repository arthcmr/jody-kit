import { forwardRef, type CSSProperties, type HTMLAttributes, type PointerEvent as ReactPointerEvent } from 'react';
import type { Box, Point } from '../../board/core/types';
import { cx } from '../../internal/cx';

/** Port side of a note: east or west (lab/StickyPorts.jsx). */
export type PortSide = 'e' | 'w';

/** Shipped port look (lab/labState.js TUNED): gap 14, dot 9, hit 26 screen px; hidden below 70% zoom. */
export const PORT_LOOK = { gap: 14, dot: 9, hit: 26, minZoom: 70 } as const;

/** Where a port dot sits, in world units: out from the side by `gap / zoom`, at `y` clamped to the box. */
export function portPoint(
  box: Box,
  side: PortSide,
  y: number | undefined,
  zoom = 1,
  gap: number = PORT_LOOK.gap,
): Point {
  const g = Math.max(0, gap) / zoom;
  return {
    x: side === 'e' ? box.x + box.w + g : box.x - g,
    y: Math.max(box.y, Math.min(box.y + box.h, y ?? box.y + box.h / 2)),
  };
}

export interface PortDotsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The note's box (world units). */
  box: Box;
  /** Sides to show (both by default). */
  sides?: readonly PortSide[];
  /** Height of the dots (world units), for example the pointer's; default the middle. */
  y?: number;
  /** Camera zoom: the dots keep their screen size. */
  zoom?: number;
  /** Subtracted from positions when the layer is not at the world origin. */
  origin?: Point;
  /** Press on a dot (start pulling an arrow). */
  onPortDown?(side: PortSide, e: ReactPointerEvent<HTMLDivElement>): void;
  /** Dot tooltip. */
  title?: string;
}

/** The blue port dots on a note's sides that pull a connector arrow (look of lab/StickyPorts.jsx). Presentational. */
export const PortDots = forwardRef<HTMLDivElement, PortDotsProps>(function PortDots(
  {
    box,
    sides = ['e', 'w'],
    y,
    zoom = 1,
    origin = { x: 0, y: 0 },
    onPortDown,
    title = 'Drag to pull an arrow',
    className,
    ...rest
  },
  ref,
) {
  const dot = Math.max(4, PORT_LOOK.dot) / zoom;
  const hit = Math.max(dot, PORT_LOOK.hit / zoom);
  return (
    <div ref={ref} data-jk="port-dots" className={cx('pointer-events-none absolute left-0 top-0', className)} {...rest}>
      {sides.map((sd) => {
        const p = portPoint(box, sd, y, zoom);
        return (
          <div
            key={sd}
            data-nodrag
            data-port={sd}
            title={title}
            onPointerDown={(e) => {
              e.stopPropagation();
              onPortDown?.(sd, e);
            }}
            className="pointer-events-auto absolute flex cursor-crosshair items-center justify-center"
            style={{ left: p.x - origin.x - hit / 2, top: p.y - origin.y - hit / 2, width: hit, height: hit }}
          >
            <div className="jk-port-dot" style={{ width: dot, height: dot, '--jk-z': zoom } as CSSProperties} />
          </div>
        );
      })}
    </div>
  );
});
