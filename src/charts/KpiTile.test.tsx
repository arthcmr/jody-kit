import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { KpiTile } from './KpiTile';

describe('KpiTile: plain variant, sizes and the delta slot', () => {
  it('defaults are unchanged: the grey tile, the 22 px number and the computed change line', () => {
    const { container } = render(<KpiTile label="Revenue" value={1200} previous={1000} unit="money" period="month" />);
    const root = container.firstElementChild!;
    expect(root).not.toHaveAttribute('data-variant');
    expect(root).not.toHaveAttribute('data-size');
    expect(root.className).toContain('bg-[color:var(--panel2)]');
    const value = container.querySelector('[data-jk-part="value"]')!;
    expect(value.className).toContain('text-[22px]');
    expect(value).not.toHaveAttribute('title');
    expect(screen.getByText(/vs previous month/)).toBeInTheDocument();
  });

  it('plain has no fill and no padding; xl is the figure size with the value as its tooltip', () => {
    const { container } = render(<KpiTile variant="plain" size="xl" label="Runway" value={16.5} display="16.5 mo" />);
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute('data-variant', 'plain');
    expect(root).toHaveAttribute('data-size', 'xl');
    expect(root.className).not.toContain('bg-[color:var(--panel2)]');
    expect(root.className).not.toContain('px-3');
    const value = container.querySelector('[data-jk-part="value"]')!;
    expect(value.className).toContain('text-figure');
    expect(value.className).toContain('tabular-nums');
    expect(value).toHaveAttribute('title', '16.5 mo');
  });

  it('lg is the smaller figure size', () => {
    const { container } = render(<KpiTile size="lg" label="Cash" value={12} />);
    expect(container.querySelector('[data-jk-part="value"]')!.className).toContain('text-figure-sm');
  });

  it('the delta slot replaces the computed change and keeps the note after it', () => {
    const { container } = render(
      <KpiTile label="Runway" value={16} previous={18} delta={<i data-testid="chip" />} note="vs last month" />,
    );
    const line = container.querySelector('[data-jk-part="delta"]')!;
    expect(screen.getByTestId('chip')).toBeInTheDocument();
    expect(line).toHaveTextContent('vs last month');
    expect(line).not.toHaveTextContent('vs previous');
    expect(line.className).toContain('flex-wrap');
  });

  it('delta false leaves the change line out', () => {
    const { container } = render(<KpiTile label="Runway" value={16} previous={18} delta={false} />);
    expect(container.querySelector('[data-jk-part="delta"]')).toBeNull();
  });

  it('sizes the trend line when asked', () => {
    const { container, rerender } = render(<KpiTile label="A" value={1} spark={[1, 2, 3]} />);
    expect(container.querySelector('[data-jk="sparkline"]')).toHaveAttribute('width', '64');
    rerender(<KpiTile label="A" value={1} spark={[1, 2, 3]} sparkWidth={112} sparkHeight={36} />);
    expect(container.querySelector('[data-jk="sparkline"]')).toHaveAttribute('width', '112');
    expect(container.querySelector('[data-jk="sparkline"]')).toHaveAttribute('height', '36');
  });
});
