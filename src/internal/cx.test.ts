import { describe, expect, it } from 'vitest';
import { cx } from './cx';

describe('cx', () => {
  it('joins truthy parts and skips falsy ones', () => {
    expect(cx('a', false, null, undefined, 0, '', 'b')).toBe('a b');
  });
  it('returns an empty string for nothing', () => {
    expect(cx()).toBe('');
  });
});
