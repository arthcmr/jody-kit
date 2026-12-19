import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Input } from './Input';
import { Select } from './Select';

describe('Input', () => {
  it('adds w-full and h-9 by default and forwards the ref', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input ref={ref} aria-label="Name" />);
    const i = screen.getByLabelText('Name');
    expect(ref.current).toBe(i);
    expect(i).toHaveClass('w-full', 'h-9');
  });
  it.each(['w-24', 'w-28', 'flex-1 w-24', 'sm:w-44 w-full'])('suppresses default width for %s', (cls) => {
    render(<Input aria-label="x" className={cls} />);
    const i = screen.getByLabelText('x');
    if (cls === 'sm:w-44 w-full') expect(i.className.match(/(^|\s)w-full/g)).toHaveLength(1);
    else expect(i).not.toHaveClass('w-full');
  });
  it('keeps w-full for flex-1 and suppresses h-9 when an h-* class is given', () => {
    render(<Input aria-label="a" className="flex-1" />);
    expect(screen.getByLabelText('a')).toHaveClass('w-full');
    render(<Input aria-label="b" className="h-12" />);
    expect(screen.getByLabelText('b')).not.toHaveClass('h-9');
  });
  it('passes native attributes and typing works', async () => {
    const on = vi.fn();
    render(<Input aria-label="p" type="password" placeholder="Key" onChange={on} />);
    await userEvent.type(screen.getByLabelText('p'), 'ab');
    expect(on).toHaveBeenCalledTimes(2);
    expect(screen.getByPlaceholderText('Key')).toHaveAttribute('type', 'password');
  });
});

describe('Select', () => {
  it('is a native select with options; the chevron is decorative', () => {
    const { container } = render(
      <Select aria-label="Theme" defaultValue="dark">
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </Select>,
    );
    const s = screen.getByRole('combobox', { name: 'Theme' });
    expect(s.tagName).toBe('SELECT');
    expect(s).toHaveValue('dark');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
  it('sends w-* classes (also responsive) to the wrapper and the rest to the select', async () => {
    const ref = createRef<HTMLSelectElement>();
    const { container } = render(
      <Select ref={ref} aria-label="s" className="w-40 sm:w-44 mt-1" onChange={() => {}}>
        <option>A</option>
      </Select>,
    );
    const wrap = container.firstElementChild as HTMLElement;
    expect(wrap).toHaveClass('w-40', 'sm:w-44', 'inline-block');
    const s = screen.getByLabelText('s');
    expect(ref.current).toBe(s);
    expect(s).toHaveClass('mt-1', 'w-full');
    expect(s).not.toHaveClass('w-40');
  });
  it('fires onChange', async () => {
    const on = vi.fn();
    render(
      <Select aria-label="c" onChange={on}>
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>,
    );
    await userEvent.selectOptions(screen.getByLabelText('c'), 'b');
    expect(on).toHaveBeenCalledOnce();
  });
});
