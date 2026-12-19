import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Spinner } from './Spinner';

describe('Spinner', () => {
  it('is decorative without a label', () => {
    const { container } = render(<Spinner />);
    const s = container.firstElementChild as HTMLElement;
    expect(s).toHaveAttribute('aria-hidden', 'true');
    expect(s).not.toHaveAttribute('role');
  });
  it('is a status with a label', () => {
    render(<Spinner label="Loading" className="text-ink" />);
    const s = screen.getByRole('status', { name: 'Loading' });
    expect(s).not.toHaveAttribute('aria-hidden');
    expect(s).toHaveClass('text-ink');
  });
});
