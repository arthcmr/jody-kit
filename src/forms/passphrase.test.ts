import { describe, expect, it } from 'vitest';
import { scorePassphrase } from './passphrase';

describe('scorePassphrase', () => {
  it('scores empty as 0 and not ok', () => {
    expect(scorePassphrase('')).toMatchObject({ score: 0, ok: false, hint: '' });
  });
  it('rises with length and variety', () => {
    expect(scorePassphrase('abc').score).toBe(1);
    expect(scorePassphrase('abcdefgh').score).toBe(1);
    expect(scorePassphrase('abcdefghijkl').score).toBe(2);
    expect(scorePassphrase('Abcdefghij12').ok).toBe(true);
    expect(scorePassphrase('correct horse battery staple').score).toBe(4);
    expect(scorePassphrase('correct horse battery staple').ok).toBe(true);
  });
  it('caps repeated characters and common passwords', () => {
    expect(scorePassphrase('aaaaaaaaaaaaaaaaaaaa').score).toBe(1);
    expect(scorePassphrase('MyPassword12345!').score).toBe(1);
    expect(scorePassphrase('MyPassword12345!').ok).toBe(false);
  });
});
