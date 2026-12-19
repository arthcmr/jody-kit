import { describe, expect, it } from 'vitest';
import { hostOf, linksIn } from './urls';

// Port of links/urls.test.js with synthetic hosts.
describe('linksIn (D-43): only-links text becomes links, anything else stays text', () => {
  it('accepts bare domains, full URLs, angle brackets and localhost', () => {
    expect(linksIn('example.org')).toEqual(['https://example.org/']);
    expect(linksIn(' https://design.example.org/file?x=1\nwww.example.org/team ')).toEqual([
      'https://design.example.org/file?x=1',
      'https://www.example.org/team',
    ]);
    expect(linksIn('<https://radio.example.org>')).toEqual(['https://radio.example.org/']);
    expect(linksIn('http://localhost:5390/x')).toEqual(['http://localhost:5390/x']);
  });
  it('refuses text, mixed text and other schemes', () => {
    expect(linksIn('Just a thought')).toBeNull();
    expect(linksIn('see example.org')).toBeNull();
    expect(linksIn('hello')).toBeNull();
    expect(linksIn('javascript:alert(1)')).toBeNull();
    expect(linksIn('')).toBeNull();
    expect(linksIn(Array.from({ length: 31 }, (_, i) => `a${i}.example.org`).join(' '))).toBeNull();
  });
});

describe('hostOf', () => {
  it('strips www and survives junk', () => {
    expect(hostOf('https://www.example.org/a')).toBe('example.org');
    expect(hostOf('not a url')).toBe('');
  });
});
