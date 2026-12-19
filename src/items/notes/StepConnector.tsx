import { forwardRef, type HTMLAttributes } from 'react';
import type { Box, Point } from '../../board/core/types';
import type { StickyColor } from '../../tokens/colors';
import { STICKY_COLORS } from '../../tokens/colors';
import { cx } from '../../internal/cx';
import { paperVars } from './stickyText';

/** Left offset of the line from the parent's left edge (Sticky.jsx: left-[9px]). */
export const STEP_LINE_X = 9;

/**
 * Where the connector line goes, in the boxes' units: from the parent's bottom down to the middle of the last child,
 * 9 px in from the parent's left edge (Sticky.jsx:114, height = column height - STEP.h / 2). Null without children.
 */
export function stepConnectorBox(parent: Box, children: readonly Box[]): Box | null {
  if (!children.length) return null;
  const top = parent.y + parent.h;
  const bottom = Math.max(...children.map((c) => c.y + c.h / 2));
  if (bottom <= top) return null;
  return { x: parent.x + STEP_LINE_X, y: top, w: 2, h: bottom - top };
}

export interface StepConnectorProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Parent box (world units). */
  parent: Box;
  /** Child boxes, in order (world units). */
  children: readonly Box[];
  /** The parent's paper colors (the line mixes edge 85% and ink 15%). Default yellow. */
  paper?: Pick<StickyColor, 'bg' | 'edge' | 'ink'>;
  /** Hidden while the parent is folded. */
  folded?: boolean;
  /** Subtracted from positions when the layer is not at the world origin (for example the parent's own x, y). */
  origin?: Point;
}

/**
 * The vertical line down an open column of sub-notes. Presentational: the board draws it in its world layer, between a
 * parent and its children, from their boxes.
 */
export const StepConnector = forwardRef<HTMLDivElement, StepConnectorProps>(function StepConnector(
  { parent, children, paper = STICKY_COLORS.butter, folded, origin = { x: 0, y: 0 }, className, style, ...rest },
  ref,
) {
  const b = folded ? null : stepConnectorBox(parent, children);
  if (!b) return null;
  return (
    <div
      ref={ref}
      data-jk="step-connector"
      data-card="sticky-layer"
      aria-hidden
      className={cx('jk-step-line', className)}
      style={{ ...paperVars(paper), left: b.x - origin.x, top: b.y - origin.y, height: b.h, ...style }}
      {...rest}
    />
  );
});
