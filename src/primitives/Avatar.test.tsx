import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Avatar, initialsOf, toneFor } from './Avatar';

describe('initialsOf', () => {
  it('takes the first letters of two words', () => {
    expect(initialsOf('Ada Lovelace')).toBe('AL');
    expect(initialsOf('grace brewster murray hopper')).toBe('GB');
    expect(initialsOf('Cher')).toBe('C');
  });
  it('drops an email part and falls back to ?', () => {
    expect(initialsOf('Ada Lovelace <ada@example.com>')).toBe('AL');
    expect(initialsOf('')).toBe('?');
    expect(initialsOf(undefined)).toBe('?');
  });
});

describe('toneFor', () => {
  it('is deterministic and case-insensitive', () => {
    expect(toneFor('Ada Lovelace')).toBe(toneFor('ada lovelace'));
    expect(toneFor('Ada Lovelace')).toBe(toneFor('Ada Lovelace'));
  });
  it('is neutral without a name', () => {
    expect(toneFor('')).toBe('neutral');
  });
});

describe('Avatar', () => {
  it('shows initials with an accessible name', () => {
    render(<Avatar name="Ada Lovelace" />);
    const a = screen.getByRole('img', { name: 'Ada Lovelace' });
    expect(a).toHaveTextContent('AL');
    expect(a).toHaveAttribute('data-jk', 'avatar');
    expect(a).toHaveAttribute('data-kind', 'initials');
    expect(a).toHaveAttribute('data-tone', toneFor('Ada Lovelace'));
  });
  it('honors size, tone and className last', () => {
    render(<Avatar name="Bo" size="lg" tone="ink" className="extra" label="Bo (you)" />);
    const a = screen.getByRole('img', { name: 'Bo (you)' });
    expect(a).toHaveAttribute('data-size', 'lg');
    expect(a).toHaveAttribute('data-tone', 'ink');
    expect(a.className.endsWith('extra')).toBe(true);
  });
  it('shows a photo and falls back to initials when it fails', () => {
    const { container } = render(<Avatar name="Ada Lovelace" src="https://example.org/a.png" />);
    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('src', 'https://example.org/a.png');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('AL')).toBeInTheDocument();
  });
  it('shows an icon, which wins over initials', () => {
    render(<Avatar name="Ada" icon={<svg data-testid="ic" />} />);
    expect(screen.getByTestId('ic')).toBeInTheDocument();
    expect(screen.queryByText('A')).toBeNull();
  });
  it('is decorative with no name and no label', () => {
    const { container } = render(<Avatar />);
    const a = container.firstElementChild!;
    expect(a).toHaveAttribute('aria-hidden', 'true');
    expect(a.querySelector('svg')).not.toBeNull();
  });
});
