import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';
import { Tooltip } from './Tooltip';

describe('Tooltip', () => {
  it('shows on focus at once and on hover after the delay, linked by aria-describedby', () => {
    vi.useFakeTimers();
    render(
      <Tooltip content="Refresh now" delay={300}>
        <button>r</button>
      </Tooltip>,
    );
    const b = screen.getByText('r');
    fireEvent.mouseEnter(b);
    expect(screen.queryByRole('tooltip')).toBeNull();
    act(() => void vi.advanceTimersByTime(300));
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('Refresh now');
    expect(b).toHaveAttribute('aria-describedby', tip.id);
    fireEvent.mouseLeave(b);
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.focus(b);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.blur(b);
    expect(screen.queryByRole('tooltip')).toBeNull();
    vi.useRealTimers();
  });
  it('Escape hides the tooltip first and leaves the dialog open', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="M">
        <Tooltip content="Hint">
          <button>h</button>
        </Tooltip>
      </Modal>,
    );
    fireEvent.focus(screen.getByText('h'));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByText('h'), { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByText('h'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('sits above the open layers and can be disabled', () => {
    const { rerender } = render(
      <>
        <Modal open onClose={() => {}} title="M" />
        <Tooltip content="Tip" open>
          <button>x</button>
        </Tooltip>
      </>,
    );
    expect(Number(screen.getByRole('tooltip').style.zIndex)).toBeGreaterThan(50);
    rerender(
      <Tooltip content="Tip" open disabled>
        <button>x</button>
      </Tooltip>,
    );
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
