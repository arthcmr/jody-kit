import { forwardRef, type ButtonHTMLAttributes } from 'react';
import type { Box, Point } from '../../board/core/types';
import { STEP, stackHeight } from '../../board/core/layout/stack';
import { STICKY_COLORS, type StickyColor } from '../../tokens/colors';
import { cx } from '../../internal/cx';
import { paperVars } from './stickyText';

/** Height of the Add a step button. */
export const ADD_STEP_H = 34;

/** Where "Add a step" goes under a parent with `n` open steps (Sticky.jsx:177): below the column, indented 18. */
export function addStepBox(parent: Box, n: number): Box {
  const colH = stackHeight(n);
  return {
    x: parent.x + STEP.indent,
    y: parent.y + parent.h + (colH ? colH + STEP.gap : STEP.top),
    w: parent.w - STEP.indent,
    h: ADD_STEP_H,
  };
}

export interface AddStepProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Parent box (world units). */
  parent: Box;
  /** Number of open steps under it. */
  count: number;
  /** The parent's paper colors. Default yellow. */
  paper?: Pick<StickyColor, 'bg' | 'edge' | 'ink'>;
  /** Subtracted from positions when the layer is not at the world origin. */
  origin?: Point;
  /** Button text. */
  label?: string;
}

/**
 * The dashed "Add a step" button at the end of a column (Sticky.jsx AddStep). The board shows it while the parent or
 * one of its steps is selected, not editing and not folded; `onClick` adds a step (`addSubNoteOps`).
 */
export const AddStep = forwardRef<HTMLButtonElement, AddStepProps>(function AddStep(
  {
    parent,
    count,
    paper = STICKY_COLORS.butter,
    origin = { x: 0, y: 0 },
    label = 'Add a step',
    className,
    style,
    onClick,
    ...rest
  },
  ref,
) {
  const b = addStepBox(parent, count);
  return (
    <button
      ref={ref}
      type="button"
      data-jk="add-step"
      data-nodrag
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      className={cx(
        'jk-add-step focus-ring absolute flex h-[34px] items-center gap-1.5 rounded-[9px] px-2.5 text-[12.5px] font-medium',
        className,
      )}
      style={{ ...paperVars(paper), left: b.x - origin.x, top: b.y - origin.y, width: b.w, ...style }}
      {...rest}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-[13px] w-[13px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        aria-hidden
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
      {label}
    </button>
  );
});
