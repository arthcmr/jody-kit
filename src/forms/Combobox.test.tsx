import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Combobox, type ComboboxOption } from './Combobox';

const OPTIONS: ComboboxOption[] = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta', disabled: true },
  { value: 'c', label: 'Gamma' },
  { value: 'd', label: 'Delta' },
];

describe('Combobox', () => {
  it('has the ARIA combobox wiring and opens with ArrowDown', async () => {
    const user = userEvent.setup();
    render(<Combobox label="Greek" options={OPTIONS} />);
    const cb = screen.getByRole('combobox', { name: 'Greek' });
    expect(cb).toHaveAttribute('aria-expanded', 'false');
    expect(cb).toHaveAttribute('aria-autocomplete', 'list');
    await user.click(cb);
    await user.keyboard('{Escape}');
    await user.keyboard('{ArrowDown}');
    expect(cb).toHaveAttribute('aria-expanded', 'true');
    const list = screen.getByRole('listbox');
    expect(cb).toHaveAttribute('aria-controls', list.id);
    expect(cb).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[0]!.id);
  });
  it('moves over enabled options, wraps, and chooses with Enter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Combobox label="Greek" options={OPTIONS} onChange={onChange} />);
    const cb = screen.getByRole('combobox');
    await user.click(cb);
    await user.keyboard('{ArrowDown}'); // Alpha active when opened on click, so this moves to Gamma (Beta is disabled)
    expect(cb.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Gamma' }).id);
    await user.keyboard('{ArrowDown}{ArrowDown}'); // Delta, wrap to Alpha
    expect(cb.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Alpha' }).id);
    await user.keyboard('{ArrowUp}'); // wrap back to Delta
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('d', OPTIONS[3]);
    expect(cb).toHaveValue('Delta');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
  it('filters while typing and Escape reverts the text', async () => {
    const user = userEvent.setup();
    render(<Combobox label="Greek" options={OPTIONS} defaultValue="a" />);
    const cb = screen.getByRole('combobox');
    expect(cb).toHaveValue('Alpha');
    await user.clear(cb);
    await user.type(cb, 'ta');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Beta', 'Delta']);
    await user.keyboard('{Escape}');
    expect(cb).toHaveValue('Alpha');
    expect(cb).toHaveAttribute('aria-expanded', 'false');
  });
  it('picks with the mouse and keeps focus in the input', async () => {
    const user = userEvent.setup();
    render(<Combobox label="Greek" options={OPTIONS} />);
    const cb = screen.getByRole('combobox');
    await user.click(cb);
    await user.click(screen.getByRole('option', { name: 'Gamma' }));
    expect(cb).toHaveValue('Gamma');
    expect(cb).toHaveFocus();
  });
  it('ignores disabled options and shows the empty text', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Combobox label="Greek" options={OPTIONS} onChange={onChange} />);
    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByRole('option', { name: 'Beta' }));
    expect(onChange).not.toHaveBeenCalled();
    await user.type(screen.getByRole('combobox'), 'zzz');
    expect(screen.getByText('No results')).toBeInTheDocument();
  });
  it('clears with the clear button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Combobox label="Greek" options={OPTIONS} defaultValue="a" clearable onChange={onChange} />);
    await user.click(screen.getByLabelText('Clear'));
    expect(onChange).toHaveBeenCalledWith(null, null);
    expect(screen.getByRole('combobox')).toHaveValue('');
  });
  it('searches asynchronously, debounced, and aborts the superseded query', async () => {
    const user = userEvent.setup();
    const signals: AbortSignal[] = [];
    const onSearch = vi.fn(async (q: string, signal: AbortSignal) => {
      signals.push(signal);
      await new Promise((r) => setTimeout(r, 5));
      return q ? [{ value: q, label: `Result ${q}` }] : [{ value: 'x', label: 'Suggested' }];
    });
    render(<Combobox label="Remote" onSearch={onSearch} debounceMs={30} />);
    const cb = screen.getByRole('combobox');
    await user.click(cb);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Suggested' })).toBeInTheDocument());
    await user.type(cb, 'abc');
    await waitFor(() => expect(screen.getByRole('option', { name: 'Result abc' })).toBeInTheDocument());
    const queries = onSearch.mock.calls.map((c) => c[0]);
    expect(queries).toEqual(['', 'abc']);
    expect(signals[0]!.aborted).toBe(true);
    await user.keyboard('{Enter}');
    expect(cb).toHaveValue('Result abc');
  });
  it('shows an error line when the search rejects', async () => {
    const user = userEvent.setup();
    render(
      <Combobox
        label="Remote"
        onSearch={async () => {
          throw new Error('x');
        }}
      />,
    );
    await user.click(screen.getByRole('combobox'));
    await waitFor(() => expect(screen.getByText('Could not load results')).toBeInTheDocument());
  });
});
