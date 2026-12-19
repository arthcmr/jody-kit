import { describe, expect, it } from 'vitest';
import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ScrollArea } from './ScrollArea';

function size(el: HTMLElement, v: { clientHeight: number; scrollHeight: number; scrollTop: number }) {
  for (const [k, val] of Object.entries(v))
    Object.defineProperty(el, k, { configurable: true, writable: true, value: val });
}

describe('ScrollArea', () => {
  it('defaults to a thin, y-scrolling, focusable area with data-scroll', () => {
    const { container } = render(<ScrollArea>content</ScrollArea>);
    const s = container.firstElementChild!;
    expect(s).toHaveAttribute('data-jk', 'scroll-area');
    expect(s).toHaveAttribute('data-scroll');
    expect(s).toHaveAttribute('data-axis', 'y');
    expect(s).toHaveAttribute('data-bar', 'thin');
    expect(s).toHaveAttribute('tabindex', '0');
    expect(s).not.toHaveAttribute('data-fade');
  });
  it('supports the no-scrollbar variant, a label and a ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(<ScrollArea ref={ref} scrollbar="none" label="Messages" />);
    const s = screen.getByRole('region', { name: 'Messages' });
    expect(ref.current).toBe(s);
    expect(s).toHaveAttribute('data-bar', 'none');
  });
  it('marks the bottom edge while there is more below, and the top after scrolling', () => {
    const { container } = render(<ScrollArea fade="both">long</ScrollArea>);
    const s = container.firstElementChild as HTMLElement;
    expect(s).toHaveAttribute('data-fade');
    size(s, { clientHeight: 200, scrollHeight: 600, scrollTop: 0 });
    fireEvent.scroll(s);
    expect(s).toHaveAttribute('data-more-bottom');
    expect(s).not.toHaveAttribute('data-more-top');
    size(s, { clientHeight: 200, scrollHeight: 600, scrollTop: 150 });
    fireEvent.scroll(s);
    expect(s).toHaveAttribute('data-more-top');
    expect(s).toHaveAttribute('data-more-bottom');
    size(s, { clientHeight: 200, scrollHeight: 600, scrollTop: 400 });
    fireEvent.scroll(s);
    expect(s).toHaveAttribute('data-more-top');
    expect(s).not.toHaveAttribute('data-more-bottom');
  });
  it('fade=true only fades the bottom', () => {
    const { container } = render(<ScrollArea fade>long</ScrollArea>);
    const s = container.firstElementChild as HTMLElement;
    size(s, { clientHeight: 200, scrollHeight: 600, scrollTop: 150 });
    fireEvent.scroll(s);
    expect(s).toHaveAttribute('data-more-bottom');
    expect(s).not.toHaveAttribute('data-more-top');
  });
});
