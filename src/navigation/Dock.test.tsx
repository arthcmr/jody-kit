import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dock, type DockTool } from './Dock';
import { Gallery } from './Gallery';

const tools: DockTool[] = [
  { id: 'select', label: 'Select', icon: <i />, keys: 'V' },
  { id: 'hand', label: 'Pan', icon: <i />, keys: 'H' },
  { id: 'pen', label: 'Draw', icon: <i />, keys: 'D' },
  { id: 'sticky', label: 'Sticky note', icon: <i />, keys: 'N', kind: 'action' },
  { id: 'section', label: 'Section', icon: <i />, keys: '⇧S' },
];

describe('Dock', () => {
  it('shows tools with the active one pressed and reports presses', async () => {
    const user = userEvent.setup();
    const onToolSelect = vi.fn();
    render(
      <Dock breakpoint="desktop" tools={tools} activeTool="select" onToolSelect={onToolSelect} onSubmit={() => {}} />,
    );
    const bar = screen.getByRole('toolbar', { name: 'Board tools' });
    expect(within(bar).getByRole('button', { name: 'Select' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(bar).getByRole('button', { name: 'Pan' })).toHaveAttribute('aria-pressed', 'false');
    // actions have no pressed state
    expect(within(bar).getByRole('button', { name: 'Sticky note' })).not.toHaveAttribute('aria-pressed');
    await user.click(within(bar).getByRole('button', { name: 'Draw' }));
    expect(onToolSelect).toHaveBeenCalledWith('pen');
    expect(within(bar).getByRole('button', { name: 'Section' })).toHaveAttribute('aria-keyshortcuts', '⇧S');
  });

  it('sends trimmed text on Enter and clears the field; empty text is not sent', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Dock tools={[]} onToolSelect={() => {}} onSubmit={onSubmit} />);
    const input = screen.getByRole('textbox', { name: 'Tell Jody what you need' });
    await user.type(input, '   {Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(input, ' Plan the launch {Enter}');
    expect(onSubmit).toHaveBeenCalledWith('Plan the launch');
    expect(input).toHaveValue('');
    await user.type(input, 'again');
    await user.click(screen.getByRole('button', { name: 'Send to Jody' }));
    expect(onSubmit).toHaveBeenLastCalledWith('again');
  });

  it('works controlled, and Escape leaves the field', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Dock tools={[]} onToolSelect={() => {}} onSubmit={() => {}} value="abc" onValueChange={onValueChange} />);
    const input = screen.getByRole('textbox');
    await user.type(input, 'd');
    expect(onValueChange).toHaveBeenCalledWith('abcd');
    expect(input).toHaveValue('abc');
    await user.keyboard('{Escape}');
    expect(input).not.toHaveFocus();
  });

  it('shows a context chip that clears and changes the placeholder', async () => {
    const user = userEvent.setup();
    const clear = vi.fn();
    render(
      <Dock
        tools={[]}
        onToolSelect={() => {}}
        onSubmit={() => {}}
        context={{ label: 'Q3 plan' }}
        onClearContext={clear}
      />,
    );
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'What about it?');
    await user.click(screen.getByRole('button', { name: /Clear the item you are asking about: Q3 plan/ }));
    expect(clear).toHaveBeenCalled();
  });

  it('listening state: stop button, wave bars and placeholder', async () => {
    const user = userEvent.setup();
    const onMic = vi.fn();
    const { rerender } = render(<Dock tools={[]} onToolSelect={() => {}} onSubmit={() => {}} onMic={onMic} />);
    await user.click(screen.getByRole('button', { name: 'Talk to Jody' }));
    expect(onMic).toHaveBeenCalled();
    rerender(<Dock tools={[]} onToolSelect={() => {}} onSubmit={() => {}} onMic={onMic} status="listening" />);
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'Listening…');
  });

  it('record button toggles its label', async () => {
    const user = userEvent.setup();
    const onRecord = vi.fn();
    const { rerender } = render(
      <Dock breakpoint="desktop" tools={[]} onToolSelect={() => {}} onSubmit={() => {}} onRecord={onRecord} />,
    );
    await user.click(screen.getByRole('button', { name: 'Record your screen' }));
    expect(onRecord).toHaveBeenCalled();
    rerender(
      <Dock
        breakpoint="desktop"
        tools={[]}
        onToolSelect={() => {}}
        onSubmit={() => {}}
        onRecord={onRecord}
        recording
      />,
    );
    expect(screen.getByRole('button', { name: 'Stop recording' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('folds tools beyond two into a More menu on a phone', async () => {
    const user = userEvent.setup();
    const onToolSelect = vi.fn();
    render(
      <Dock breakpoint="phone" tools={tools} onToolSelect={onToolSelect} onSubmit={() => {}} onRecord={() => {}} />,
    );
    expect(screen.getByRole('button', { name: 'Select' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Draw' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Record your screen' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'More tools' }));
    await user.click(await screen.findByRole('menuitem', { name: /Section/ }));
    expect(onToolSelect).toHaveBeenCalledWith('section');
  });

  it('hides the tools but keeps the prompt', () => {
    render(<Dock hideTools tools={tools} onToolSelect={() => {}} onSubmit={() => {}} />);
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('opens the gallery from the add button and forwards the ref', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLElement>();
    const onPick = vi.fn();
    render(
      <Dock
        ref={ref}
        breakpoint="desktop"
        tools={tools.slice(0, 1)}
        onToolSelect={() => {}}
        onSubmit={() => {}}
        renderGallery={({ open, setOpen, anchorRef }) => (
          <Gallery
            open={open}
            onOpenChange={setOpen}
            anchor={anchorRef}
            onPick={onPick}
            entries={[{ type: 'sticky', title: 'Sticky note', group: 'basics' }]}
          />
        )}
      />,
    );
    expect(ref.current).toHaveAttribute('data-jk', 'dock');
    const add = screen.getByRole('button', { name: 'Add to board' });
    expect(add).toHaveAttribute('aria-expanded', 'false');
    await user.click(add);
    expect(add).toHaveAttribute('aria-expanded', 'true');
    const dialog = await screen.findByRole('dialog', { name: 'Add to the board' });
    await user.click(within(dialog).getByRole('button', { name: 'Sticky note' }));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ type: 'sticky' }));
    await waitFor(() => expect(add).toHaveAttribute('aria-expanded', 'false'));
  });
});
