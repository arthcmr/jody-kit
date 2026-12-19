import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Skeleton } from './Skeleton';

describe('Skeleton', () => {
  it('is decorative by default and sizes from props', () => {
    const { container } = render(<Skeleton width={120} height="2rem" className="x" />);
    const s = container.firstElementChild as HTMLElement;
    expect(s).toHaveAttribute('aria-hidden', 'true');
    expect(s.style.width).toBe('120px');
    expect(s.style.height).toBe('2rem');
    expect(s.className).toContain('jk-skeleton');
    expect(s.className.endsWith('x')).toBe(true);
  });
  it('is a status when labelled', () => {
    render(<Skeleton label="Loading cards" shape="block" />);
    expect(screen.getByRole('status', { name: 'Loading cards' })).toHaveAttribute('data-shape', 'block');
  });
  it('renders stacked lines', () => {
    const { container } = render(<Skeleton lines={3} />);
    expect(container.querySelectorAll('[data-jk-part="line"]')).toHaveLength(3);
  });
});
