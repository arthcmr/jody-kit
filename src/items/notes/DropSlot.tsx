import { forwardRef, type HTMLAttributes } from 'react';
import type { Box, Point } from '../../board/core/types';
import { cx } from '../../internal/cx';

export interface DropSlotProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The slot (world units): `DropPreview.rect` from `stackDropTarget().over`, or `stackSlot(parent, index)`. */
  rect: Box;
  /** Pill text: `DropPreview.label` ("Drop to make it a step", "Drop to add a step"). */
  label?: string;
  /** Subtracted from positions when the layer is not at the world origin. */
  origin?: Point;
}

/**
 * Where a sticky dragged onto a task will land (Sticky.jsx DropSlot): a dashed accent slot with its label. The board
 * draws it from the drop preview; the parent shows its accent ring (`Sticky dropping`).
 */
export const DropSlot = forwardRef<HTMLDivElement, DropSlotProps>(function DropSlot(
  { rect, label = 'Drop to make it a step', origin = { x: 0, y: 0 }, className, style, ...rest },
  ref,
) {
  return (
    <div
      ref={ref}
      data-jk="drop-slot"
      className={cx(
        'jk-drop-slot absolute z-10 grid place-items-center rounded-[9px] text-[12px] font-semibold',
        className,
      )}
      style={{ left: rect.x - origin.x, top: rect.y - origin.y, width: rect.w, height: rect.h, ...style }}
      {...rest}
    >
      {label}
    </div>
  );
});
