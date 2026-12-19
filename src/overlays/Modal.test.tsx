import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, Modal } from './Modal';

function Harness(props: Partial<React.ComponentProps<typeof Modal>>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>open</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Invite people" footer={<button>Send</button>} {...props}>
        <input aria-label="Email" />
      </Modal>
    </>
  );
}

describe('Modal', () => {
  it('portals a labelled modal dialog to the body', () => {
    render(
      <Modal open onClose={() => {}} title="Hello" subtitle="Sub">
        Body
      </Modal>,
    );
    const d = screen.getByRole('dialog', { name: 'Hello' });
    expect(d).toHaveAttribute('aria-modal', 'true');
    expect(d).toHaveAccessibleDescription('Sub');
    expect(d.closest('[data-overlay="modal"]')?.parentElement).toBe(document.body);
    expect(d.closest<HTMLElement>('[data-overlay]')!.style.zIndex).toBe('50');
  });
  it('focuses the first control that is not the close button, traps Tab and returns focus', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByText('open');
    await user.click(trigger);
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus());
    await user.tab();
    expect(screen.getByText('Send')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Email')).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });
  it('honors [data-autofocus] and initialFocus', async () => {
    const { unmount } = render(
      <Modal open onClose={() => {}} title="A">
        <button>one</button>
        <button data-autofocus>two</button>
      </Modal>,
    );
    await waitFor(() => expect(screen.getByText('two')).toHaveFocus());
    unmount();
    function WithRef() {
      const ref = useRef<HTMLButtonElement>(null);
      return (
        <Modal open onClose={() => {}} title="B" initialFocus={ref}>
          <button>one</button>
          <button ref={ref}>three</button>
        </Modal>
      );
    }
    render(<WithRef />);
    await waitFor(() => expect(screen.getByText('three')).toHaveFocus());
  });
  it('closeOnEscape={false} keeps it open', () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} title="A" closeOnEscape={false} />);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
  it('backdrop press closes only the top layer', () => {
    const lower = vi.fn();
    const upper = vi.fn();
    render(
      <>
        <Modal open onClose={lower} title="Lower" />
        <Modal open onClose={upper} title="Upper" />
      </>,
    );
    const overlays = document.querySelectorAll<HTMLElement>('[data-overlay="modal"]');
    expect(overlays[1].style.zIndex).toBe('60');
    fireEvent.mouseDown(overlays[0]);
    expect(lower).not.toHaveBeenCalled();
    fireEvent.mouseDown(overlays[1]);
    expect(upper).toHaveBeenCalledTimes(1);
  });
  it('closeOnBackdrop={false} and hideClose', () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} aria-label="Bare" closeOnBackdrop={false} hideClose />);
    fireEvent.mouseDown(document.querySelector('[data-overlay="modal"]')!);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Bare' })).toBeInTheDocument();
  });
  it('applies size and floor, and Dialog is the same component', () => {
    render(<Dialog open onClose={() => {}} title="Big" size="xl" floor={80} labels={{ close: 'Dismiss' }} />);
    expect(screen.getByRole('dialog')).toHaveClass('max-w-4xl');
    expect(document.querySelector<HTMLElement>('[data-overlay]')!.style.zIndex).toBe('80');
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
  });
});
