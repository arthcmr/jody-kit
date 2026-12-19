import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHIP_DOCK_SPOT_H, CHIP_DOCK_SPOT_W, ChipDockSpot, MusicChip, TimerChip, inChipDockSpot } from './TimerChip';

const drag = (el: Element, dx: number, dy = 0, from = { x: 200, y: 300 }) => {
  fireEvent.pointerDown(el, { button: 0, clientX: from.x, clientY: from.y });
  fireEvent.pointerMove(window, { clientX: from.x + dx, clientY: from.y + dy });
  fireEvent.pointerUp(window, { clientX: from.x + dx, clientY: from.y + dy });
};

afterEach(() => {
  document.querySelectorAll('[data-jk="chip-ghost"]').forEach((n) => n.remove());
});

describe('inChipDockSpot', () => {
  it('is the top 84 px of the right 520 px', () => {
    expect([CHIP_DOCK_SPOT_H, CHIP_DOCK_SPOT_W]).toEqual([84, 520]);
    expect(inChipDockSpot(900, 40, 1200)).toBe(true);
    expect(inChipDockSpot(900, 84, 1200)).toBe(false);
    expect(inChipDockSpot(680, 10, 1200)).toBe(false);
    expect(inChipDockSpot(681, 10, 1200)).toBe(true);
  });
});

describe('chip drag out', () => {
  const base = { seconds: 1500, running: false, onToggle: () => {}, onOpen: () => {} };

  it('does not drag at 5 px and drags at 7 px', () => {
    const out = vi.fn();
    render(<TimerChip {...base} onDragOut={out} />);
    const chip = document.querySelector('[data-jk="timer-chip"]')!;
    drag(chip, 5);
    expect(out).not.toHaveBeenCalled();
    drag(chip, 7);
    expect(out).toHaveBeenCalledWith('timer', { x: 207, y: 300 });
  });

  it('shows a ghost label while dragging and removes it on release', () => {
    render(<TimerChip {...base} onDragOut={() => {}} />);
    const chip = document.querySelector('[data-jk="timer-chip"]')!;
    fireEvent.pointerDown(chip, { button: 0, clientX: 10, clientY: 300 });
    fireEvent.pointerMove(window, { clientX: 40, clientY: 300 });
    expect(screen.getByText('Timer · drop on the board')).toBeInTheDocument();
    // the ghost sits on the drag-ghost layer of the z ladder (--z-modal)
    expect(screen.getByText('Timer · drop on the board')).toHaveClass('z-modal');
    fireEvent.pointerUp(window, { clientX: 40, clientY: 300 });
    expect(screen.queryByText('Timer · drop on the board')).toBeNull();
  });

  it('lets go over the dock spot without calling onDragOut', () => {
    const out = vi.fn();
    render(<TimerChip {...base} onDragOut={out} />);
    const chip = document.querySelector('[data-jk="timer-chip"]')!;
    drag(chip, 40, 0, { x: window.innerWidth - 100, y: 40 });
    expect(out).not.toHaveBeenCalled();
  });

  it('works on the music chip in both shapes', () => {
    const out = vi.fn();
    const { rerender } = render(<MusicChip onOpen={() => {}} onDragOut={out} />);
    drag(document.querySelector('[data-jk="music-chip"]')!, 20);
    expect(out).toHaveBeenCalledWith('music', { x: 220, y: 300 });
    rerender(<MusicChip station="Rain on a roof" onOpen={() => {}} onDragOut={out} />);
    drag(document.querySelector('[data-jk="music-chip"]')!, 1);
    expect(out).toHaveBeenCalledTimes(1);
  });

  it('does not drag without onDragOut', () => {
    render(<TimerChip {...base} />);
    const chip = document.querySelector('[data-jk="timer-chip"]')!;
    fireEvent.pointerDown(chip, { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(window, { clientX: 50, clientY: 0 });
    expect(screen.queryByText('Timer · drop on the board')).toBeNull();
  });
});

describe('cardOut', () => {
  it('hides each chip while its card is on the board', () => {
    const { rerender } = render(
      <TimerChip seconds={60} running={false} onToggle={() => {}} onOpen={() => {}} cardOut />,
    );
    expect(document.querySelector('[data-jk="timer-chip"]')).toBeNull();
    rerender(<TimerChip seconds={60} running={false} onToggle={() => {}} onOpen={() => {}} />);
    expect(document.querySelector('[data-jk="timer-chip"]')).not.toBeNull();
    rerender(<MusicChip onOpen={() => {}} cardOut />);
    expect(document.querySelector('[data-jk="music-chip"]')).toBeNull();
    rerender(<MusicChip station="Rain on a roof" onOpen={() => {}} cardOut />);
    expect(document.querySelector('[data-jk="music-chip"]')).toBeNull();
  });
});

describe('ChipDockSpot', () => {
  it('names the chip that goes back', () => {
    const { rerender } = render(<ChipDockSpot kind="timer" />);
    expect(screen.getByText('Let go to put the timer back here')).toBeInTheDocument();
    rerender(<ChipDockSpot kind="music" />);
    expect(screen.getByText('Let go to put the music back here')).toBeInTheDocument();
  });
});
