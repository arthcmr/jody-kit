import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DurationField } from './DurationField';
import { FileDrop, matchesAccept } from './FileDrop';
import { PassphraseField } from './PassphraseField';
import { keyValue } from './rangeMath';
import { SecretField } from './SecretField';
import { SegmentClock } from './SegmentClock';
import { useFormState } from './useFormState';

describe('SegmentClock', () => {
  it('draws mm:ss with a spoken label', () => {
    const { container } = render(<SegmentClock seconds={25 * 60 + 5} />);
    expect(screen.getByRole('timer')).toHaveAccessibleName('25 minutes 05 seconds');
    expect(container.querySelectorAll('svg')).toHaveLength(4);
  });
});

describe('DurationField', () => {
  function C({ onChange }: { onChange?: (n: number) => void }) {
    const [v, setV] = useState(1500);
    return <DurationField value={v} label="Timer" onChange={(n) => (setV(n), onChange?.(n))} />;
  }
  it('edits by typing, commits on Enter and returns focus to the clock', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<C onChange={onChange} />);
    await user.click(screen.getByRole('button'));
    const input = screen.getByRole('textbox');
    await user.clear(input);
    await user.type(input, '1h30{Enter}');
    expect(onChange).toHaveBeenCalledWith(5400);
    expect(screen.getByRole('button', { name: /Timer 90:00/ })).toBeInTheDocument();
  });
  it('flags invalid text and keeps the old value on Escape', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<C onChange={onChange} />);
    await user.click(screen.getByRole('button'));
    const input = screen.getByRole('textbox');
    await user.clear(input);
    await user.type(input, 'abc{Enter}');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Try 45, 45:30 or 1h30');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('SecretField', () => {
  it('masks, reveals, and sets safe attributes', async () => {
    const user = userEvent.setup();
    render(<SecretField label="API key" defaultValue="sk-demo" />);
    const i = screen.getByLabelText('API key');
    expect(i).toHaveAttribute('type', 'password');
    expect(i).toHaveAttribute('autocomplete', 'off');
    expect(i).toHaveAttribute('spellcheck', 'false');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    expect(i).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide' })).toHaveAttribute('aria-pressed', 'true');
  });
  it('calls onDetect with the trimmed pasted text and never logs it', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const onDetect = vi.fn();
    render(<SecretField label="API key" onDetect={onDetect} />);
    const i = screen.getByLabelText('API key');
    i.focus();
    fireEvent.paste(i, { clipboardData: { getData: () => '  sk-or-demo123 ' } });
    await waitFor(() => expect(onDetect).toHaveBeenCalledWith('sk-or-demo123'));
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
  it('submits on Enter', async () => {
    const onSubmit = vi.fn();
    render(<SecretField label="k" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('k'), 'abc{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('abc');
  });
});

describe('PassphraseField', () => {
  it('shows the strength bar and hint, and reports strength', async () => {
    const onStrength = vi.fn();
    render(<PassphraseField label="Passphrase" onStrength={onStrength} />);
    const i = screen.getByLabelText('Passphrase');
    expect(i).toHaveAttribute('autocomplete', 'new-password');
    await userEvent.type(i, 'correct horse battery staple');
    expect(screen.getByRole('progressbar', { name: 'Passphrase strength' })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('Strong enough.')).toBeInTheDocument();
    expect(onStrength).toHaveBeenLastCalledWith(expect.objectContaining({ ok: true, score: 4 }));
  });
  it('takes a custom scorer, and unlock mode has no bar', () => {
    render(
      <PassphraseField label="P" defaultValue="x" strength={() => ({ score: 2, ok: false, hint: 'Custom hint' })} />,
    );
    expect(screen.getByText('Custom hint')).toBeInTheDocument();
    render(<PassphraseField label="Q" mode="unlock" />);
    expect(screen.getByLabelText('Q')).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  });
});

describe('FileDrop', () => {
  const file = (name: string, type: string) => new File(['x'], name, { type });
  it('matches accept lists', () => {
    expect(matchesAccept({ name: 'a.PNG', type: 'image/png' }, 'image/*')).toBe(true);
    expect(matchesAccept({ name: 'a.pdf', type: '' }, '.pdf,.txt')).toBe(true);
    expect(matchesAccept({ name: 'a.csv', type: 'text/csv' }, 'text/csv')).toBe(true);
    expect(matchesAccept({ name: 'a.zip', type: 'application/zip' }, 'image/*,.pdf')).toBe(false);
    expect(matchesAccept({ name: 'a.zip', type: '' }, '')).toBe(true);
  });
  it('opens the native picker with Enter and Space, and hands over picked files', async () => {
    const user = userEvent.setup();
    const onFiles = vi.fn();
    const { container } = render(<FileDrop onFiles={onFiles} accept="image/*" multiple label="Add files" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    const zone = screen.getByRole('button', { name: 'Add files' });
    zone.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(click).toHaveBeenCalledTimes(2);
    await user.upload(input, [file('a.png', 'image/png'), file('b.png', 'image/png')]);
    expect(onFiles).toHaveBeenCalledWith([expect.any(File), expect.any(File)]);
  });
  it('shows the over state, filters dropped files and keeps one when not multiple', () => {
    const onFiles = vi.fn();
    const onReject = vi.fn();
    render(<FileDrop onFiles={onFiles} onReject={onReject} accept="image/*" label="Drop" />);
    const zone = screen.getByRole('button', { name: 'Drop' });
    const files = [file('a.png', 'image/png'), file('b.zip', 'application/zip'), file('c.png', 'image/png')];
    fireEvent.dragOver(zone, { dataTransfer: { types: ['Files'], files } });
    expect(zone).toHaveAttribute('data-over', 'true');
    fireEvent.drop(zone, { dataTransfer: { types: ['Files'], files } });
    expect(zone).toHaveAttribute('data-over', 'false');
    expect(onReject).toHaveBeenCalledWith([files[1]]);
    expect(onFiles).toHaveBeenCalledWith([files[0]]);
  });
  it('does nothing when disabled', async () => {
    const onFiles = vi.fn();
    render(<FileDrop onFiles={onFiles} disabled label="Off" />);
    const zone = screen.getByRole('button', { name: 'Off' });
    fireEvent.drop(zone, { dataTransfer: { types: ['Files'], files: [file('a.png', 'image/png')] } });
    expect(onFiles).not.toHaveBeenCalled();
    expect(zone).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('keyValue', () => {
  it('maps slider keys', () => {
    expect(keyValue('ArrowRight', 5, 0, 100, 1)).toBe(6);
    expect(keyValue('ArrowDown', 0, 0, 100, 1)).toBe(0);
    expect(keyValue('PageUp', 5, 0, 100, 1)).toBe(15);
    expect(keyValue('End', 5, 0, 100, 1)).toBe(100);
    expect(keyValue('a', 5, 0, 100, 1)).toBeNull();
    expect(keyValue('ArrowRight', 0.5, 0, 1, 0.01)).toBe(0.51);
  });
});

describe('useFormState', () => {
  const validate = (v: { name: string; ok: boolean }) => ({ name: v.name.trim() ? undefined : 'Required' });
  it('shows errors only after blur or submit, and binds events and values', () => {
    const { result } = renderHook(() => useFormState({ initialValues: { name: '', ok: false }, validate }));
    expect(result.current.isValid).toBe(false);
    expect(result.current.errors.name).toBeUndefined();
    act(() => result.current.bind('name').onBlur());
    expect(result.current.errors.name).toBe('Required');
    expect(result.current.bind('name')['aria-invalid']).toBe(true);
    act(() => result.current.bind('name').onChange({ target: { value: 'Ada', type: 'text' } }));
    expect(result.current.values.name).toBe('Ada');
    expect(result.current.errors.name).toBeUndefined();
    expect(result.current.dirty).toBe(true);
    act(() => result.current.bind('ok', { checkbox: true }).onChange(true));
    expect(result.current.bind('ok', { checkbox: true }).checked).toBe(true);
  });
  it('blocks an invalid submit, runs a valid one, and reports submit errors', async () => {
    const onSubmit = vi.fn().mockRejectedValueOnce(new Error('Server said no')).mockResolvedValue(undefined);
    const { result } = renderHook(() => useFormState({ initialValues: { name: '', ok: false }, validate, onSubmit }));
    await act(() => result.current.handleSubmit());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(result.current.errors.name).toBe('Required');
    act(() => result.current.setValue('name', 'Ada'));
    await act(() => result.current.handleSubmit({ preventDefault() {} }));
    expect(result.current.submitError).toBe('Server said no');
    expect(result.current.submitting).toBe(false);
    await act(() => result.current.handleSubmit());
    expect(result.current.submitError).toBeUndefined();
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
  it('sets server errors and resets', () => {
    const { result } = renderHook(() => useFormState({ initialValues: { name: 'x', ok: false }, validate }));
    act(() => result.current.setError('name', 'Taken'));
    act(() => result.current.setTouched('name'));
    expect(result.current.errors.name).toBe('Taken');
    act(() => result.current.setValue('name', 'y'));
    expect(result.current.allErrors.name).toBeUndefined();
    act(() => result.current.reset());
    expect(result.current.values.name).toBe('x');
    expect(result.current.dirty).toBe(false);
  });
});
