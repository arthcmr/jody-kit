import { afterEach, describe, expect, it } from 'vitest';
import { applyTheme, resolveTheme } from './theme';

afterEach(() => {
  for (const a of ['data-theme', 'data-accent', 'data-canvas']) document.documentElement.removeAttribute(a);
});

describe('theme', () => {
  it('resolves explicit themes as given', () => {
    expect(resolveTheme('dark')).toBe('dark');
    expect(resolveTheme('light')).toBe('light');
  });
  it('writes data attributes on <html>', () => {
    applyTheme('dark', { accent: 'orange', canvas: 'warm' });
    const el = document.documentElement;
    expect(el.getAttribute('data-theme')).toBe('dark');
    expect(el.getAttribute('data-accent')).toBe('orange');
    expect(el.getAttribute('data-canvas')).toBe('warm');
    applyTheme('light', { accent: 'blue', canvas: 'default' });
    expect(el.getAttribute('data-theme')).toBe('light');
    expect(el.hasAttribute('data-accent')).toBe(false);
    expect(el.hasAttribute('data-canvas')).toBe(false);
  });
});
