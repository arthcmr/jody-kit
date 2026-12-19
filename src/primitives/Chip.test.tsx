import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Chip } from './Chip';

describe('Chip', () => {
  it('is a button; selected sets aria-pressed and data-selected', () => {
    const { rerender } = render(<Chip>All</Chip>);
    expect(screen.getByRole('button', { name: 'All' })).not.toHaveAttribute('aria-pressed');
    rerender(<Chip selected>All</Chip>);
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('data-selected', 'true');
  });
  it('renders count and size', () => {
    render(
      <Chip size={28} count={4}>
        Email
      </Chip>,
    );
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByRole('button')).toHaveAttribute('data-size', '28');
  });
  it('removable renders two buttons and remove does not trigger onClick', async () => {
    const onClick = vi.fn();
    const onRemove = vi.fn();
    render(
      <Chip onClick={onClick} onRemove={onRemove} removeLabel="Remove Email">
        Email
      </Chip>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove Email' }));
    expect(onRemove).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Email' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
