import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { BottomSheet } from './BottomSheet';
import { Modal } from './Modal';
import { Drawer, Sheet } from './Sheet';

describe('Sheet', () => {
  it('renders side panels with a backdrop that closes only when top', () => {
    const onClose = vi.fn();
    render(
      <Sheet open onClose={onClose} side="left" title="Filters">
        <button>apply</button>
      </Sheet>,
    );
    const d = screen.getByRole('dialog', { name: 'Filters' });
    expect(d).toHaveAttribute('data-side', 'left');
    expect(d).toHaveClass('jk-sheet-left');
    fireEvent.mouseDown(screen.getByTestId('sheet-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('Drawer defaults to the right and focuses the panel first', async () => {
    render(
      <Drawer open onClose={() => {}} title="Details">
        <button>edit</button>
      </Drawer>,
    );
    const d = screen.getByRole('dialog', { name: 'Details' });
    expect(d).toHaveAttribute('data-side', 'right');
    await waitFor(() => expect(d).toHaveFocus());
  });
  it('full sheet takes a floor so dialogs it opens stack at 90', () => {
    function Settings() {
      const [open, setOpen] = useState(false);
      return (
        <Sheet open onClose={() => {}} side="full" title="Settings" floor={80} nav={<span>nav</span>}>
          <button onClick={() => setOpen(true)}>delete</button>
          <Modal open={open} onClose={() => setOpen(false)} title="Sure?" />
        </Sheet>
      );
    }
    render(<Settings />);
    const sheet = screen.getByRole('dialog', { name: 'Settings' });
    expect(sheet.style.zIndex).toBe('80');
    expect(screen.getByText('nav').closest('nav')).toBeInTheDocument();
    fireEvent.click(screen.getByText('delete'));
    expect(document.querySelector<HTMLElement>('[data-overlay="modal"]')!.style.zIndex).toBe('90');
  });
  it('Escape closes only the top layer and onExited runs after the exit', async () => {
    const onClose = vi.fn();
    const onExited = vi.fn();
    const { rerender } = render(<Sheet open onClose={onClose} title="S" onExited={onExited} />);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(<Sheet open={false} onClose={onClose} title="S" onExited={onExited} />);
    await waitFor(() => expect(onExited).toHaveBeenCalledTimes(1));
  });
  it('side bottom renders a BottomSheet', () => {
    render(<Sheet open onClose={() => {}} side="bottom" title="Share" />);
    expect(screen.getByRole('dialog', { name: 'Share' })).toHaveAttribute('data-jk', 'bottom-sheet');
  });
});

describe('BottomSheet', () => {
  it('drag down past the threshold dismisses', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(<BottomSheet open onClose={onClose} title="Actions" />);
    const handle = document.querySelector('[data-jk-part="handle"]')!;
    fireEvent.touchStart(handle, { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.touchMove(handle, { touches: [{ clientX: 10, clientY: 140 }] });
    fireEvent.touchEnd(handle);
    vi.advanceTimersByTime(200);
    expect(onClose).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
  it('a short drag snaps back', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(<BottomSheet open onClose={onClose} aria-label="Actions" />);
    const handle = document.querySelector('[data-jk-part="handle"]')!;
    fireEvent.touchStart(handle, { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.touchMove(handle, { touches: [{ clientX: 10, clientY: 40 }] });
    fireEvent.touchEnd(handle);
    vi.advanceTimersByTime(200);
    expect(onClose).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
  it('backdrop tap closes', () => {
    const onClose = vi.fn();
    render(<BottomSheet open onClose={onClose} aria-label="Actions" />);
    fireEvent.click(screen.getByTestId('sheet-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
