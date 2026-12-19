import { describe, expect, it } from 'vitest';
import { formatHotkey, hotkeyParts, isMacPlatform, isTypingTarget, matchHotkey, parseHotkey } from './hotkeys';

const ev = (
  key: string,
  m: Partial<{ meta: boolean; ctrl: boolean; shift: boolean; alt: boolean; code: string }> = {},
) => ({
  key,
  code: m.code,
  metaKey: !!m.meta,
  ctrlKey: !!m.ctrl,
  shiftKey: !!m.shift,
  altKey: !!m.alt,
});

describe('parseHotkey', () => {
  it('parses modifiers, aliases, sequences and the plus key', () => {
    expect(parseHotkey('mod+k')).toEqual([{ key: 'k', mod: true, ctrl: false, shift: false, alt: false }]);
    expect(parseHotkey('g d').map((s) => s.key)).toEqual(['g', 'd']);
    expect(parseHotkey('esc')[0].key).toBe('escape');
    expect(parseHotkey('mod++')[0]).toMatchObject({ key: '+', mod: true });
    expect(parseHotkey('shift+alt+Up')[0]).toMatchObject({ key: 'arrowup', shift: true, alt: true });
    expect(parseHotkey('  ')).toEqual([]);
  });
});

describe('matchHotkey', () => {
  it('mod is Command on Mac and Control elsewhere', () => {
    expect(matchHotkey(ev('k', { meta: true }), 'mod+k', { mac: true })).toBe(true);
    expect(matchHotkey(ev('k', { ctrl: true }), 'mod+k', { mac: true })).toBe(false);
    expect(matchHotkey(ev('k', { ctrl: true }), 'mod+k', { mac: false })).toBe(true);
    expect(matchHotkey(ev('k', { ctrl: true }), 'ctrl+k', { mac: true })).toBe(true);
  });
  it('compares shift for letters but not for shifted symbols', () => {
    expect(matchHotkey(ev('S', { shift: true }), 'shift+s', { mac: false })).toBe(true);
    expect(matchHotkey(ev('s'), 'shift+s', { mac: false })).toBe(false);
    expect(matchHotkey(ev('?', { shift: true }), '?', { mac: false })).toBe(true);
  });
  it('matches letters by code when Alt changes the character', () => {
    expect(matchHotkey(ev('˚', { alt: true, code: 'KeyK' }), 'alt+k', { mac: true })).toBe(true);
  });
  it('rejects extra modifiers and empty specs', () => {
    expect(matchHotkey(ev('n', { meta: true }), 'n', { mac: true })).toBe(false);
    expect(matchHotkey(ev('n'), '', { mac: true })).toBe(false);
  });
});

describe('formatHotkey', () => {
  it('uses Mac symbols or PC names', () => {
    expect(formatHotkey('mod+shift+z', { mac: true })).toBe('⇧⌘Z');
    expect(formatHotkey('mod+shift+z', { mac: false })).toBe('Ctrl+Shift+Z');
    expect(formatHotkey('g d', { mac: true })).toBe('G D');
    expect(formatHotkey(',', { mac: true })).toBe(',');
    expect(formatHotkey('enter', { mac: true })).toBe('↩');
    expect(formatHotkey('esc', { mac: false })).toBe('Esc');
    expect(hotkeyParts('alt+ctrl+k', { mac: true })).toEqual([['⌃', '⌥', 'K']]);
  });
  it('detects Mac platforms', () => {
    expect(isMacPlatform('MacIntel')).toBe(true);
    expect(isMacPlatform('iPhone')).toBe(true);
    expect(isMacPlatform('Win32')).toBe(false);
  });
  it('detects typing targets', () => {
    const input = document.createElement('input');
    const box = document.createElement('input');
    box.type = 'checkbox';
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(box)).toBe(false);
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true);
    expect(isTypingTarget(document.createElement('div'))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
