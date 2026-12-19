import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InlineEdit } from './InlineEdit';

const setup = (props: Partial<React.ComponentProps<typeof InlineEdit>> = {}) => {
  const onCommit = vi.fn();
  const onCancel = vi.fn();
  render(<InlineEdit value="Planning" label="Page name" onCommit={onCommit} onCancel={onCancel} {...props} />);
  return { onCommit, onCancel };
};

describe('InlineEdit', () => {
  it('shows the value as a button and edits on click', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Planning' }));
    const input = screen.getByRole('textbox', { name: 'Page name' });
    expect(input).toHaveValue('Planning');
    expect(input).toHaveFocus();
  });
  it('edits with Enter and F2', async () => {
    setup();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });
  it('starts on F2', async () => {
    setup();
    await userEvent.tab();
    await userEvent.keyboard('{F2}');
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });
  it('commits the trimmed value on Enter and returns focus to the button', async () => {
    const { onCommit } = setup();
    await userEvent.click(screen.getByRole('button'));
    await userEvent.keyboard('{Control>}a{/Control}  Roadmap {Enter}');
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('Roadmap');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button')).toHaveFocus();
  });
  it('cancels on Escape without committing', async () => {
    const { onCommit, onCancel } = setup();
    await userEvent.click(screen.getByRole('button'));
    await userEvent.keyboard('Nope{Escape}');
    expect(onCommit).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Planning' })).toBeInTheDocument();
  });
  it('commits on blur', async () => {
    const { onCommit } = setup();
    await userEvent.click(screen.getByRole('button'));
    await userEvent.keyboard('{Control>}a{/Control}Focus');
    await userEvent.tab();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('Focus');
  });
  it('does not commit an unchanged or empty value', async () => {
    const { onCommit } = setup();
    await userEvent.click(screen.getByRole('button'));
    await userEvent.keyboard('{Enter}');
    await userEvent.click(screen.getByRole('button'));
    await userEvent.keyboard('{Control>}a{/Control}{Backspace}{Enter}');
    expect(onCommit).not.toHaveBeenCalled();
  });
  it('commits empty with allowEmpty', async () => {
    const { onCommit } = setup({ allowEmpty: true });
    await userEvent.click(screen.getByRole('button'));
    await userEvent.keyboard('{Control>}a{/Control}{Backspace}{Enter}');
    expect(onCommit).toHaveBeenCalledWith('');
  });
  it('does not start when disabled', async () => {
    setup({ disabled: true });
    await userEvent.click(screen.getByRole('button'));
    expect(screen.queryByRole('textbox')).toBeNull();
  });
  it('keeps Enter from reaching ancestors', async () => {
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <InlineEdit value="a" label="n" onCommit={() => {}} editing />
      </div>,
    );
    await userEvent.keyboard('x');
    expect(outer).not.toHaveBeenCalled();
  });
  it('supports controlled editing', async () => {
    const onEditingChange = vi.fn();
    setup({ editing: false, onEditingChange });
    await userEvent.click(screen.getByRole('button'));
    expect(onEditingChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
