import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Progress } from './Progress';
import { ProgressRing } from './ProgressRing';

describe('Progress', () => {
  it('exposes progressbar semantics and a fill width', () => {
    const { container } = render(<Progress value={1} max={3} label="Sub-notes" />);
    const bar = screen.getByRole('progressbar', { name: 'Sub-notes' });
    expect(bar).toHaveAttribute('aria-valuenow', '1');
    expect(bar).toHaveAttribute('aria-valuemax', '3');
    const fill = container.querySelector<HTMLElement>('[data-jk-part="fill"]')!;
    expect(parseFloat(fill.style.width)).toBeCloseTo(33.33, 1);
  });
  it('clamps out of range and bad values', () => {
    const { container, rerender } = render(<Progress value={250} />);
    expect(container.querySelector<HTMLElement>('[data-jk-part="fill"]')!.style.width).toBe('100%');
    rerender(<Progress value={-4} />);
    expect(container.querySelector<HTMLElement>('[data-jk-part="fill"]')!.style.width).toBe('0%');
    rerender(<Progress value={Number.NaN} />);
    expect(container.querySelector<HTMLElement>('[data-jk-part="fill"]')!.style.width).toBe('0%');
  });
  it('shows "{done} of {total} done" and lets labels override it', () => {
    const { rerender } = render(<Progress value={2} max={5} showLabel />);
    expect(screen.getByText('2 of 5 done')).toBeInTheDocument();
    rerender(<Progress value={2} max={5} showLabel labels={{ done: (v, m) => `${v}/${m}` }} />);
    expect(screen.getByText('2/5')).toBeInTheDocument();
  });
  it('carries size and tone and renders trailing', () => {
    const { container } = render(<Progress value={40} size="xs" tone="ok" trailing="40%" />);
    expect(container.firstElementChild).toHaveAttribute('data-size', 'xs');
    expect(container.firstElementChild).toHaveAttribute('data-tone', 'ok');
    expect(screen.getByText('40%')).toBeInTheDocument();
  });
});

describe('ProgressRing', () => {
  it('computes the arc from the value', () => {
    const { container } = render(
      <ProgressRing value={25} size={40} stroke={4} label="Upload">
        25%
      </ProgressRing>,
    );
    expect(screen.getByRole('progressbar', { name: 'Upload' })).toHaveAttribute('aria-valuenow', '25');
    const fill = container.querySelector('.jk-ring-fill')!;
    const r = (40 - 4) / 2;
    const c = 2 * Math.PI * r;
    expect(Number(fill.getAttribute('stroke-dasharray'))).toBeCloseTo(c);
    expect(Number(fill.getAttribute('stroke-dashoffset'))).toBeCloseTo(c * 0.75);
    expect(screen.getByText('25%')).toBeInTheDocument();
  });
});
