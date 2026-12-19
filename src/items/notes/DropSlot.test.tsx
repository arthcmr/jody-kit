import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { STEP, stackSlot } from '../../board/core/layout/stack';
import { DropSlot } from './DropSlot';

const parent = { x: 40, y: 40, w: 160, h: 112 };

describe('DropSlot (D-95, D-97)', () => {
  it('draws the join look: a dashed slot, the seam in the gap above it and the link pill centred on the seam, no text', () => {
    const rect = stackSlot(parent, 1);
    const { container } = render(<DropSlot rect={rect} index={1} />);
    const slot = container.querySelector('[data-jk="drop-slot"]') as HTMLElement;
    const seam = container.querySelector('[data-jk-part="drop-seam"]') as HTMLElement;
    const pill = container.querySelector('[data-jk-part="drop-pill"]') as HTMLElement;
    expect(slot).toHaveClass('jk-join-slot');
    expect(seam).toHaveClass('jk-join-seam');
    expect(pill).toHaveClass('jk-join-pill');
    expect(slot.style.left).toBe(`${rect.x}px`);
    expect(slot.style.top).toBe(`${rect.y}px`);
    // the seam is 3 high, in the middle of the STEP.gap above the slot, inset 6 each side
    expect(parseFloat(seam.style.top) + 1.5).toBeCloseTo(rect.y - STEP.gap / 2);
    expect(parseFloat(seam.style.width)).toBe(rect.w - 12);
    // the pill (22 x 16) is centred on that line and on the slot
    expect(parseFloat(pill.style.top) + 8).toBeCloseTo(rect.y - STEP.gap / 2);
    expect(parseFloat(pill.style.left) + 11).toBeCloseTo(rect.x + rect.w / 2);
    expect(container.textContent).toBe('');
  });
  it('the first step has the larger gap above it', () => {
    const rect = stackSlot(parent, 0);
    const { container } = render(<DropSlot rect={rect} />);
    const seam = container.querySelector('[data-jk-part="drop-seam"]') as HTMLElement;
    expect(parseFloat(seam.style.top) + 1.5).toBeCloseTo(rect.y - STEP.top / 2);
  });
  it('reordering inside its own thread shows only an empty box: no outline, line or pill', () => {
    const { container } = render(<DropSlot rect={stackSlot(parent, 1)} index={1} reorder />);
    expect(container.querySelector('[data-jk="drop-slot"]')).toHaveAttribute('data-reorder');
    expect(container.querySelector('.jk-join-slot, .jk-join-seam, .jk-join-pill')).toBeNull();
    expect(container.querySelectorAll('*')).toHaveLength(1);
  });
  it('subtracts the origin of the layer', () => {
    const { container } = render(<DropSlot rect={{ x: 100, y: 100, w: 80, h: 44 }} origin={{ x: 30, y: 20 }} />);
    const slot = container.querySelector('[data-jk="drop-slot"]') as HTMLElement;
    expect(slot.style.left).toBe('70px');
    expect(slot.style.top).toBe('80px');
  });
});
