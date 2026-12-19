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

describe('Progress: segments and marker', () => {
  it('draws one fill per positive part, sized by flex-grow, with the rest of the track after them', () => {
    const { container } = render(
      <Progress
        label="Month"
        max={100}
        segments={[
          { value: 40, tone: 'viz', label: 'Booked: 40' },
          { value: 0, tone: 'warn' },
          { value: -5 },
          { value: 20, color: 'var(--viz-2)', label: 'Promised: 20' },
        ]}
      />,
    );
    const track = screen.getByRole('progressbar', { name: 'Month' });
    expect(track).toHaveAttribute('data-segments');
    expect(track).toHaveAttribute('aria-valuenow', '60');
    const fills = [...container.querySelectorAll('[data-jk-part="fill"]')] as HTMLElement[];
    expect(fills).toHaveLength(2);
    expect(fills[0]).toHaveAttribute('data-tone', 'viz');
    expect(fills[0]).toHaveAttribute('title', 'Booked: 40');
    expect(fills[0]!.style.flexGrow).toBe('40');
    expect(fills[1]).not.toHaveAttribute('data-tone');
    expect(fills[1]!.style.background).toBe('var(--viz-2)');
    expect((container.querySelector('.jk-progress-rest') as HTMLElement).style.flexGrow).toBe('40');
  });

  it('shrinks parts that add up to more than max, and leaves no rest', () => {
    const { container } = render(<Progress max={50} segments={[{ value: 60 }, { value: 40 }]} />);
    const fills = [...container.querySelectorAll('[data-jk-part="fill"]')] as HTMLElement[];
    expect(fills.map((f) => Number(f.style.flexGrow))).toEqual([30, 20]);
    expect(container.querySelector('.jk-progress-rest')).toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
  });

  it('places the reference tick on the same scale, clamped to the track, with its name as the tooltip', () => {
    const { container, rerender } = render(<Progress value={30} max={120} marker={90} markerLabel="Plan $90" />);
    const marker = container.querySelector('[data-jk-part="marker"]') as HTMLElement;
    expect(marker.style.left).toBe('75%');
    expect(marker).toHaveAttribute('title', 'Plan $90');
    expect(container.querySelector('[data-jk-part="rail"]')).not.toBeNull();
    rerender(<Progress value={30} max={120} marker={500} />);
    expect((container.querySelector('[data-jk-part="marker"]') as HTMLElement).style.left).toBe('100%');
    rerender(<Progress value={30} max={120} marker={null} />);
    expect(container.querySelector('[data-jk-part="rail"]')).toBeNull();
    rerender(<Progress value={30} max={120} marker={Number.NaN} />);
    expect(container.querySelector('[data-jk-part="marker"]')).toBeNull();
  });

  it('takes valueText, the lg size and the muted tone', () => {
    const { container } = render(<Progress value={8} max={12} size="lg" tone="muted" valueText="$8 of $12 plan" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '$8 of $12 plan');
    expect(container.firstElementChild).toHaveAttribute('data-size', 'lg');
    expect(container.firstElementChild).toHaveAttribute('data-tone', 'muted');
  });

  it('with no segments and no marker it is the bar it always was', () => {
    const { container } = render(<Progress value={3} />);
    expect(container.innerHTML).toBe(
      '<div data-jk="progress" data-size="sm" data-tone="accent" class="jk-progress flex items-center gap-2"><div role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="3" class="jk-progress-track"><span data-jk-part="fill" class="jk-progress-fill" style="width: 3%;"></span></div></div>',
    );
  });
});
