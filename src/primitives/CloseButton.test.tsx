import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CloseButton } from './CloseButton';

describe('CloseButton', () => {
  it('is named Close by default and accepts a label', () => {
    const { rerender } = render(<CloseButton />);
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    rerender(<CloseButton label="Dismiss" />);
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
  });
  it('maps sizes to 28 and 32', () => {
    const { rerender } = render(<CloseButton size="sm" />);
    expect(screen.getByRole('button')).toHaveAttribute('data-size', '28');
    rerender(<CloseButton />);
    expect(screen.getByRole('button')).toHaveAttribute('data-size', '32');
  });
  it('calls onClick', async () => {
    const on = vi.fn();
    render(<CloseButton onClick={on} />);
    await userEvent.click(screen.getByRole('button'));
    expect(on).toHaveBeenCalledOnce();
  });
});
