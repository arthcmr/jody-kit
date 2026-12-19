import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Bubble } from './Bubble';
import { Bubbles } from './Bubbles';
import { createBubbles } from './bubbleStore';
import { fakeClock } from './testClock';

describe('Bubble', () => {
  it('shows the thinking dots with an accessible name when there is no text', () => {
    render(<Bubble />);
    expect(screen.getByRole('img', { name: 'Jody is thinking' })).toBeInTheDocument();
  });

  it('shows text and a close button that calls onClose', async () => {
    const onClose = vi.fn();
    render(<Bubble text="Here is the plan." onClose={onClose} />);
    expect(screen.getByText('Here is the plan.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('hides the close button while streaming', () => {
    render(<Bubble text="Writing" streaming onClose={() => {}} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('marks the error status and renders Markdown on request', () => {
    const { container } = render(<Bubble text="**bold**" status="error" markdown />);
    expect(container.firstElementChild).toHaveAttribute('data-status', 'error');
    expect(screen.getByText('bold').tagName).toBe('STRONG');
  });
});

describe('Bubbles', () => {
  it('renders the store as a polite live region and follows updates', async () => {
    const clock = fakeClock();
    const store = createBubbles({ clock });
    render(<Bubbles store={store} />);
    const region = document.querySelector('[data-jk="bubbles"]')!;
    expect(region).toHaveAttribute('aria-live', 'polite');
    let id = '';
    act(() => void (id = store.say('', { streaming: true })));
    expect(screen.getByRole('img', { name: 'Jody is thinking' })).toBeInTheDocument();
    act(() => store.update(id, { text: 'Partial' }));
    expect(screen.getByText('Partial')).toBeInTheDocument();
    act(() => store.update(id, { streaming: false }, { ms: 1000 }));
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(store.getBubbles()).toHaveLength(0);
  });

  it('removes a bubble when its time is up', () => {
    const clock = fakeClock();
    const store = createBubbles({ clock });
    render(<Bubbles store={store} />);
    act(() => void store.say('Bye soon'));
    act(() => clock.advance(6500));
    expect(screen.queryByText('Bye soon')).not.toBeInTheDocument();
  });

  it('positions itself above an anchor element', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    el.getBoundingClientRect = () => ({
      top: 700,
      right: 900,
      bottom: 760,
      left: 300,
      width: 600,
      height: 60,
      x: 300,
      y: 700,
      toJSON() {},
    });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
    render(<Bubbles store={createBubbles()} anchor={el} gap={10} />);
    const region = document.querySelector<HTMLElement>('[data-jk="bubbles"]')!;
    expect(region.dataset.anchor).toBe('element');
    expect(region.style.bottom).toBe('110px');
    expect(region.style.right).toBe('100px');
    el.remove();
  });
});
