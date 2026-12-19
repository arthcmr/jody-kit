import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Composer } from './Composer';

describe('Composer', () => {
  it('is labelled and shows the compact and big placeholders', () => {
    const { rerender } = render(<Composer />);
    expect(screen.getByRole('textbox', { name: 'Message Jody' })).toHaveAttribute('placeholder', 'Reply to Jody…');
    rerender(<Composer big />);
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'How can Jody help today?');
    expect(screen.getByRole('textbox')).toHaveAttribute('rows', '2');
  });
  it('Enter sends the trimmed text and clears; Shift+Enter adds a line', async () => {
    const onSend = vi.fn();
    render(<Composer onSend={onSend} />);
    const box = screen.getByRole('textbox');
    await userEvent.type(box, '  hello{Shift>}{Enter}{/Shift}world  ');
    expect(box).toHaveValue('  hello\nworld  ');
    expect(onSend).not.toHaveBeenCalled();
    await userEvent.type(box, '{Enter}');
    expect(onSend).toHaveBeenCalledWith('hello\nworld');
    expect(box).toHaveValue('');
  });
  it('does not send an empty message and disables the button', async () => {
    const onSend = vi.fn();
    render(<Composer onSend={onSend} />);
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox'), '   {Enter}');
    expect(onSend).not.toHaveBeenCalled();
  });
  it('the send button sends', async () => {
    const onSend = vi.fn();
    render(<Composer onSend={onSend} />);
    await userEvent.type(screen.getByRole('textbox'), 'hi');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledWith('hi');
  });
  it('while streaming the box is disabled and Stop replaces Send', async () => {
    const onStop = vi.fn();
    const onSend = vi.fn();
    render(<Composer streaming defaultValue="draft" onStop={onStop} onSend={onSend} />);
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(onStop).toHaveBeenCalledOnce();
    expect(onSend).not.toHaveBeenCalled();
  });
  it('works controlled', async () => {
    const onSend = vi.fn();
    function Host() {
      const [v, setV] = useState('');
      return <Composer value={v} onValueChange={setV} onSend={onSend} />;
    }
    render(<Host />);
    await userEvent.type(screen.getByRole('textbox'), 'abc{Enter}');
    expect(onSend).toHaveBeenCalledWith('abc');
    expect(screen.getByRole('textbox')).toHaveValue('');
  });
  it('renders the chip, mic and attachment slots', () => {
    render(<Composer contextChip={<i>chip</i>} mic={<button>mic</button>} attachments={<i>file</i>} />);
    expect(screen.getByText('chip')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'mic' })).toBeInTheDocument();
    expect(screen.getByText('file')).toBeInTheDocument();
  });
  it('does not let key presses reach board shortcuts', async () => {
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <Composer />
      </div>,
    );
    await userEvent.type(screen.getByRole('textbox'), 'a');
    expect(outer).not.toHaveBeenCalled();
  });
  it('focuses when the focus token changes', () => {
    const { rerender } = render(<Composer focusToken={1} />);
    screen.getByRole('textbox').blur();
    rerender(<Composer focusToken={2} />);
    expect(screen.getByRole('textbox')).toHaveFocus();
  });
});
