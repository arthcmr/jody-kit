import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Toaster } from './Toaster';
import { createToaster } from './toastQueue';
import { fakeClock } from './testClock';

function setup(max?: number) {
  const clock = fakeClock();
  const toaster = createToaster({ clock });
  const utils = render(<Toaster toaster={toaster} max={max} />);
  return { clock, toaster, ...utils };
}

describe('Toaster', () => {
  it('renders a polite status region and a toast with title and body', () => {
    const { toaster } = setup();
    expect(screen.getByRole('status', { name: 'Notifications' })).toHaveAttribute('aria-live', 'polite');
    act(() => void toaster.toast({ title: 'Page deleted', body: 'You can undo this.' }));
    expect(screen.getByText('Page deleted')).toBeInTheDocument();
    expect(screen.getByText('You can undo this.')).toBeInTheDocument();
    expect(screen.getByRole('status').querySelector('[data-jk="toast"]')).toHaveAttribute('data-tone', 'default');
  });

  it('announces errors assertively with role alert', () => {
    const { toaster } = setup();
    act(() => void toaster.error('Could not save'));
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save');
    act(() => void toaster.success('Saved'));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('shows a tone glyph', () => {
    const { toaster } = setup();
    act(() => {
      toaster.success('ok');
      toaster.info('fyi');
    });
    const glyphs = document.querySelectorAll('[data-jk-part="glyph"] svg');
    expect(glyphs).toHaveLength(2);
  });

  it('runs the action once, dismissing first', async () => {
    const { toaster } = setup();
    const order: string[] = [];
    act(
      () =>
        void toaster.toast({
          title: 'Card removed',
          action: { label: 'Undo', onClick: () => order.push(`undo:${toaster.getToasts().length}`) },
        }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(order).toEqual(['undo:0']);
    await waitFor(() => expect(screen.queryByText('Card removed')).not.toBeInTheDocument());
  });

  it('dismisses with the close button', async () => {
    const { toaster } = setup();
    act(() => void toaster.toast('Hello'));
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(toaster.getToasts()).toHaveLength(0);
    await waitFor(() => expect(screen.queryByText('Hello')).not.toBeInTheDocument());
  });

  it('auto-dismisses on the injected clock', async () => {
    const { toaster, clock } = setup();
    act(() => void toaster.toast({ title: 'Gone soon', duration: 1000 }));
    act(() => clock.advance(1000));
    expect(toaster.getToasts()).toHaveLength(0);
    await waitFor(() => expect(screen.queryByText('Gone soon')).not.toBeInTheDocument());
  });

  it('pauses while hovered and resumes after', () => {
    const { toaster, clock } = setup();
    act(() => void toaster.toast({ title: 'Hold on', duration: 1000 }));
    const region = screen.getByRole('status');
    fireEvent.mouseEnter(region);
    act(() => clock.advance(5000));
    expect(toaster.getToasts()).toHaveLength(1);
    fireEvent.mouseLeave(region);
    act(() => clock.advance(1000));
    expect(toaster.getToasts()).toHaveLength(0);
  });

  it('pauses while focus is inside', async () => {
    const { toaster, clock } = setup();
    act(() => void toaster.toast({ title: 'Focus me', duration: 1000 }));
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toHaveFocus();
    act(() => clock.advance(5000));
    expect(toaster.getToasts()).toHaveLength(1);
    act(() => screen.getByRole('button', { name: 'Dismiss' }).blur());
    act(() => clock.advance(1000));
    expect(toaster.getToasts()).toHaveLength(0);
  });

  it('Esc with focus inside dismisses the newest toast only', async () => {
    const { toaster } = setup();
    act(() => {
      toaster.toast({ title: 'older', duration: Infinity });
      toaster.toast({ title: 'newer', duration: Infinity });
    });
    await userEvent.tab();
    await userEvent.keyboard('{Escape}');
    expect(toaster.getToasts().map((t) => t.title)).toEqual(['older']);
  });

  it('shows at most max toasts and the next one when room opens', () => {
    const { toaster } = setup(2);
    act(() => {
      for (const t of ['a', 'b', 'c']) toaster.toast({ title: t, duration: Infinity });
    });
    expect(screen.queryByText('c')).not.toBeInTheDocument();
    act(() => toaster.dismiss(toaster.getToasts()[0]!.id));
    expect(screen.getByText('c')).toBeInTheDocument();
  });

  it('dismisses on a downward swipe', () => {
    vi.useFakeTimers();
    try {
      const { toaster } = setup();
      act(() => void toaster.toast({ title: 'Swipe me', duration: Infinity }));
      const el = document.querySelector('[data-jk="toast"]')!;
      fireEvent.touchStart(el, { touches: [{ clientX: 100, clientY: 100 }] });
      fireEvent.touchMove(el, { touches: [{ clientX: 100, clientY: 220 }] });
      fireEvent.touchEnd(el);
      act(() => void vi.advanceTimersByTime(200));
      expect(toaster.getToasts()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('sets placement and offset', () => {
    const toaster = createToaster({ clock: fakeClock() });
    render(<Toaster toaster={toaster} placement="top-right" offset={24} />);
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('data-placement', 'top-right');
    expect(region.style.getPropertyValue('--jk-toast-offset')).toBe('24px');
    expect(within(region).queryAllByRole('button')).toHaveLength(0);
  });
});
