import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createIcon } from './createIcon';

const Dot = createIcon('IconDot', '0 0 24 24', <circle cx="12" cy="12" r="4" />);

describe('createIcon', () => {
  it('is decorative by default: aria-hidden, no role, not focusable', () => {
    const { container } = render(<Dot />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).not.toHaveAttribute('role');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg.querySelector('title')).toBeNull();
  });

  it('with a title it is an image named by a <title>', () => {
    render(<Dot title="Record" />);
    const img = screen.getByRole('img', { name: 'Record' });
    expect(img).not.toHaveAttribute('aria-hidden');
    expect(img.querySelector('title')?.textContent).toBe('Record');
  });

  it('treats aria-label as a name too', () => {
    render(<Dot aria-label="Dot" />);
    expect(screen.getByRole('img', { name: 'Dot' })).not.toHaveAttribute('aria-hidden');
  });

  it('sizes to 16 by default and takes number or string sizes', () => {
    const { container, rerender } = render(<Dot />);
    const svg = () => container.querySelector('svg')!;
    expect(svg()).toHaveAttribute('width', '16');
    expect(svg()).toHaveAttribute('height', '16');
    rerender(<Dot size={24} />);
    expect(svg()).toHaveAttribute('width', '24');
    rerender(<Dot size="1.5em" />);
    expect(svg()).toHaveAttribute('height', '1.5em');
  });

  it('uses currentColor stroke and the .jd-i look by default, and lets props win', () => {
    const { container, rerender } = render(<Dot />);
    const svg = () => container.querySelector('svg')!;
    expect(svg()).toHaveAttribute('stroke', 'currentColor');
    expect(svg()).toHaveAttribute('fill', 'none');
    expect(svg()).toHaveAttribute('stroke-width', '1.8');
    rerender(<Dot strokeWidth={3} stroke="red" />);
    expect(svg()).toHaveAttribute('stroke-width', '3');
    expect(svg()).toHaveAttribute('stroke', 'red');
  });

  it('per-icon defaults override the base look', () => {
    const Solid = createIcon('IconSolid', '0 0 24 24', <rect width="4" height="4" />, {
      fill: 'currentColor',
      stroke: 'none',
    });
    const { container } = render(<Solid />);
    expect(container.querySelector('svg')).toHaveAttribute('fill', 'currentColor');
    expect(container.querySelector('svg')).toHaveAttribute('stroke', 'none');
  });

  it('merges className last, forwards the ref, passes svg attributes and sets data-jk', () => {
    const ref = createRef<SVGSVGElement>();
    const { container } = render(<Dot ref={ref} className="text-ink" data-testid="d" style={{ color: 'red' }} />);
    const svg = container.querySelector('svg')!;
    expect(ref.current).toBe(svg);
    expect(svg.getAttribute('class')?.split(' ').pop()).toBe('text-ink');
    expect(svg).toHaveAttribute('data-testid', 'd');
    expect(svg).toHaveAttribute('data-jk', 'icon-dot');
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
  });

  it('sets the display name', () => {
    expect(Dot.displayName).toBe('IconDot');
  });
});
