import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SearchField } from './SearchField';
import { TextArea } from './TextArea';

describe('TextArea', () => {
  it('takes rows and the kit input look', () => {
    render(<TextArea aria-label="Notes" rows={5} />);
    const t = screen.getByLabelText('Notes');
    expect(t).toHaveAttribute('rows', '5');
    expect(t).toHaveClass('jk-input');
  });
  it('grows up to the cap when autoGrow is on', async () => {
    render(<TextArea aria-label="Grow" autoGrow={100} />);
    const t = screen.getByLabelText('Grow') as HTMLTextAreaElement;
    Object.defineProperty(t, 'scrollHeight', { configurable: true, get: () => 300 });
    await userEvent.type(t, 'a');
    expect(t.style.height).toBe('100px');
    expect(t.style.overflowY).toBe('auto');
  });
});

describe('SearchField', () => {
  it('shows a clear button only with text, clears and refocuses', async () => {
    const onClear = vi.fn();
    render(<SearchField label="Search" onClear={onClear} />);
    const i = screen.getByRole('searchbox', { name: 'Search' });
    expect(screen.queryByLabelText('Clear search')).toBeNull();
    await userEvent.type(i, 'abc');
    await userEvent.click(screen.getByLabelText('Clear search'));
    expect(i).toHaveValue('');
    expect(i).toHaveFocus();
    expect(onClear).toHaveBeenCalled();
  });
  it('submits on Enter and clears on Escape without bubbling', async () => {
    const onSubmit = vi.fn();
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <SearchField label="Find" onSubmit={onSubmit} />
      </div>,
    );
    const i = screen.getByRole('searchbox');
    await userEvent.type(i, 'note{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('note');
    outer.mockClear();
    await userEvent.keyboard('{Escape}');
    expect(i).toHaveValue('');
    expect(outer).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(outer).toHaveBeenCalled();
  });
  it('works controlled', async () => {
    function C() {
      const [v, setV] = useState('x');
      return <SearchField label="S" value={v} onChange={setV} />;
    }
    render(<C />);
    await userEvent.type(screen.getByRole('searchbox'), 'yz');
    expect(screen.getByRole('searchbox')).toHaveValue('xyz');
  });
});
