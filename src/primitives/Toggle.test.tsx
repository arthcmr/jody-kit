import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Switch, Toggle } from './Toggle';

describe('Toggle', () => {
  it('is a switch with aria-checked and a name', () => {
    render(<Toggle label="Notifications" checked onChange={() => {}} />);
    const t = screen.getByRole('switch', { name: 'Notifications' });
    expect(t).toHaveAttribute('aria-checked', 'true');
    expect(t).toHaveAttribute('type', 'button');
  });
  it('calls onChange with the next value', async () => {
    const on = vi.fn();
    const { rerender } = render(<Toggle label="x" checked={false} onChange={on} />);
    await userEvent.click(screen.getByRole('switch'));
    expect(on).toHaveBeenLastCalledWith(true);
    rerender(<Toggle label="x" checked onChange={on} />);
    await userEvent.click(screen.getByRole('switch'));
    expect(on).toHaveBeenLastCalledWith(false);
  });
  it('toggles with Space and Enter', async () => {
    const on = vi.fn();
    render(<Toggle label="x" checked={false} onChange={on} />);
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{Enter}');
    expect(on).toHaveBeenCalledTimes(2);
  });
  it('stops click propagation', async () => {
    const parent = vi.fn();
    render(
      <div onClick={parent}>
        <Toggle label="x" checked={false} onChange={() => {}} />
      </div>,
    );
    await userEvent.click(screen.getByRole('switch'));
    expect(parent).not.toHaveBeenCalled();
  });
  it('does nothing when disabled; size sets data-size; Switch is the same component', async () => {
    const on = vi.fn();
    render(<Toggle label="x" size="sm" disabled checked={false} onChange={on} />);
    await userEvent.click(screen.getByRole('switch'));
    expect(on).not.toHaveBeenCalled();
    expect(screen.getByRole('switch')).toHaveAttribute('data-size', 'sm');
    expect(Switch).toBe(Toggle);
  });
});
