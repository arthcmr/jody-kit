import { forwardRef, type HTMLAttributes } from 'react';
import { Link } from 'lucide-react';
import { STEP } from '../../board/core/layout/stack';
import type { Box, Point } from '../../board/core/types';
import { cx } from '../../internal/cx';

export interface DropSlotProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The slot (world units): `DropPreview.rect` from `stackDropTarget().over`, or `stackSlot(parent, index)`. */
  rect: Box;
  /** Where in the column the slot sits (`DropPreview.index`). 0 is the first step, which has `STEP.top` above it; any other has `STEP.gap`. Default 0. */
  index?: number;
  /**
   * A subnote is being moved inside its own thread: the slot is an empty box (so the board can still measure it) with no
   * outline, no line and no pill (D-97). The other steps still part to show where it goes.
   */
  reorder?: boolean;
  /** Subtracted from positions when the layer is not at the world origin. */
  origin?: Point;
}

/**
 * Where a sticky dragged onto a task will land (Sticky.jsx DropSlot, D-95, D-97), drawn like connecting two cards: the
 * join slot's dashed blue area that fades away from the seam, the seam line in the gap above it and the link pill in
 * the middle of that line. There is no text. The steps from the slot down move one place lower while it shows: mark each
 * of them `data-step-shift` (see `items.css`). The board draws it from the drop preview; the task itself draws no ring.
 */
export const DropSlot = forwardRef<HTMLDivElement, DropSlotProps>(function DropSlot(
  { rect, index = 0, reorder = false, origin = { x: 0, y: 0 }, className, style, ...rest },
  ref,
) {
  const x = rect.x - origin.x;
  const y = rect.y - origin.y;
  if (reorder) {
    return (
      <div
        ref={ref}
        data-jk="drop-slot"
        data-reorder=""
        aria-hidden
        className={cx('pointer-events-none absolute', className)}
        style={{ left: x, top: y, width: rect.w, height: rect.h, ...style }}
        {...rest}
      />
    );
  }
  const gap = index === 0 ? STEP.top : STEP.gap;
  const seamY = y - gap / 2;
  return (
    <>
      <div
        ref={ref}
        data-jk="drop-slot"
        data-step=""
        aria-hidden
        className={cx('jk-join-slot', className)}
        style={{ left: x, top: y, width: rect.w, height: rect.h, ...style }}
        {...rest}
      />
      <div
        data-jk-part="drop-seam"
        data-step=""
        aria-hidden
        className="jk-join-seam"
        style={{ left: x + 6, top: seamY - 1.5, width: rect.w - 12, height: 3 }}
      />
      <div
        data-jk-part="drop-pill"
        data-step=""
        aria-hidden
        className="jk-join-pill"
        style={{ left: x + rect.w / 2 - 11, top: seamY - 8, width: 22, height: 16 }}
      >
        <Link size={11} strokeWidth={2.6} style={{ transform: 'rotate(90deg)' }} />
      </div>
    </>
  );
});
