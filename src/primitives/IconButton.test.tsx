import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('uses label as the accessible name and defaults', () => {
    render(
      <IconButton label="Settings">
        <svg />
      </IconButton>,
    );
    const b = screen.getByRole('button', { name: 'Settings' });
    expect(b).toHaveAttribute('type', 'button');
    expect(b).toHaveAttribute('data-size', '40');
    expect(b).toHaveAttribute('data-shape', 'round');
    expect(b).toHaveAttribute('data-variant', 'ghost');
    expect(b).not.toHaveAttribute('aria-pressed');
  });
  it('applies size, shape, variant and className last', () => {
    render(
      <IconButton label="x" size={44} shape="squircle" variant="outline" className="extra">
        <svg />
      </IconButton>,
    );
    const b = screen.getByRole('button');
    expect(b).toHaveAttribute('data-size', '44');
    expect(b).toHaveAttribute('data-shape', 'squircle');
    expect(b).toHaveAttribute('data-variant', 'outline');
    expect(b.className.endsWith('extra')).toBe(true);
  });
  it('sets aria-pressed with active and shows a badge only when non zero', () => {
    const { rerender } = render(
      <IconButton label="History" active badge={3}>
        <svg />
      </IconButton>,
    );
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'History, 3' })).toBeInTheDocument();
    rerender(
      <IconButton label="History" badge={0}>
        <svg />
      </IconButton>,
    );
    expect(screen.queryByText('0')).toBeNull();
  });
  it('fires onClick and not when disabled', async () => {
    const on = vi.fn();
    const { rerender } = render(
      <IconButton label="Go" onClick={on}>
        <svg />
      </IconButton>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(on).toHaveBeenCalledOnce();
    rerender(
      <IconButton label="Go" onClick={on} disabled>
        <svg />
      </IconButton>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(on).toHaveBeenCalledOnce();
  });
});
