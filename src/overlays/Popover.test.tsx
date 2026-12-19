import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Popover } from './Popover';

describe('Popover', () => {
  it('render-prop trigger toggles, wires ARIA and portals with the pop look', async () => {
    const user = userEvent.setup();
    render(
      <Popover title="Timer" trigger={(p, { open }) => <button {...p}>{open ? 'hide' : 'show'}</button>}>
        <button>start</button>
      </Popover>,
    );
    const t = screen.getByText('show');
    expect(t).toHaveAttribute('aria-expanded', 'false');
    await user.click(t);
    const panel = screen.getByRole('dialog', { name: 'Timer' });
    expect(panel).toHaveClass('jk-pop');
    expect(panel.style.position).toBe('fixed');
    expect(t).toHaveAttribute('aria-controls', panel.id);
    await waitFor(() => expect(screen.getByText('start')).toHaveFocus());
    await user.click(screen.getByText('hide'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('Escape closes and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    render(
      <Popover aria-label="P" trigger={(p) => <button {...p}>open</button>}>
        {() => <button>inner</button>}
      </Popover>,
    );
    await user.click(screen.getByText('open'));
    await waitFor(() => expect(screen.getByText('inner')).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(screen.queryByText('inner')).toBeNull();
    expect(screen.getByText('open')).toHaveFocus();
  });
  it('outside press closes; the anchor and panel do not', () => {
    const onOpenChange = vi.fn();
    function C() {
      const ref = useRef<HTMLButtonElement>(null);
      const [open, setOpen] = useState(true);
      return (
        <>
          <button ref={ref}>anchor</button>
          <div>outside</div>
          <Popover
            open={open}
            onOpenChange={(o) => {
              onOpenChange(o);
              setOpen(o);
            }}
            anchor={ref}
            aria-label="P"
          >
            <span>inside</span>
          </Popover>
        </>
      );
    }
    render(<C />);
    fireEvent.pointerDown(screen.getByText('anchor'));
    fireEvent.pointerDown(screen.getByText('inside'));
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText('outside'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
  it('nested popovers: Escape and outside press close the top one first', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    function C() {
      const a = useRef<HTMLButtonElement>(null);
      const b = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={a}>a</button>
          <div>away</div>
          <Popover open onClose={outer} anchor={a} aria-label="outer" trapFocus={false}>
            <button ref={b}>b</button>
          </Popover>
          <Popover open onClose={inner} anchor={b} aria-label="inner" trapFocus={false}>
            <span>deep</span>
          </Popover>
        </>
      );
    }
    render(<C />);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText('away'));
    expect(inner).toHaveBeenCalledTimes(2);
    expect(outer).not.toHaveBeenCalled();
  });
  it('closeOnEscape and closeOnOutsidePress can be turned off; plain variant', () => {
    const onClose = vi.fn();
    const ref = { current: document.body };
    render(
      <Popover
        open
        onClose={onClose}
        anchor={ref}
        aria-label="P"
        closeOnEscape={false}
        closeOnOutsidePress={false}
        variant="plain"
      />,
    );
    fireEvent.keyDown(document.body, { key: 'Escape' });
    fireEvent.pointerDown(document.documentElement);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toHaveClass('jk-pop-plain');
  });
});
