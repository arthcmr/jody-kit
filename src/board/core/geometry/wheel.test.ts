import { describe, expect, it } from 'vitest';
import { isPinch, mouseLike, wheelIntent, type WheelInput } from './wheel';

const base: WheelInput = { deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, metaKey: false, shiftKey: false };
// a mouse notch (Chrome: wheelDeltaY -120 for deltaY 100) and a two-finger trackpad scroll
const mouse = (over: Partial<WheelInput> = {}): WheelInput => ({ ...base, deltaY: 100, wheelDeltaY: -120, ...over });
const pad = (over: Partial<WheelInput> = {}): WheelInput => ({
  ...base,
  deltaX: 3,
  deltaY: 12,
  wheelDeltaY: -36,
  ...over,
});
const pinch = (over: Partial<WheelInput> = {}): WheelInput => ({
  ...pad(),
  ctrlKey: true,
  deltaY: 4,
  wheelDeltaY: -12,
  ...over,
});

describe('mouseLike and isPinch', () => {
  it('tells a mouse wheel from a trackpad', () => {
    expect(mouseLike(mouse())).toBe(true);
    expect(mouseLike(pad())).toBe(false);
    expect(mouseLike({ ...base, deltaMode: 1, deltaY: 3 })).toBe(true); // line mode
    // no legacy delta: big whole vertical steps
    expect(mouseLike({ ...base, deltaY: 100 })).toBe(true);
    expect(mouseLike({ ...base, deltaY: 4.5 })).toBe(false);
    expect(mouseLike({ ...base, deltaX: 2, deltaY: 100 })).toBe(false);
    // legacy delta that is neither 3x nor a notch: falls back to the size rule
    expect(mouseLike({ ...base, deltaY: 60, wheelDelta: -50 })).toBe(true);
  });
  it('a pinch has Ctrl from the browser, not from the key', () => {
    expect(isPinch(pinch())).toBe(true);
    expect(isPinch(pinch({ ctrlDown: true }))).toBe(false);
    expect(isPinch(pinch({ metaKey: true }))).toBe(false);
    expect(isPinch(pad())).toBe(false);
  });
});

describe('wheelIntent (D-101, D-111)', () => {
  it('scroll mode: the wheel pans, Cmd or Ctrl zooms, a pinch zooms', () => {
    expect(wheelIntent(mouse(), 'scroll')).toBe('pan');
    expect(wheelIntent(mouse({ metaKey: true }), 'scroll')).toBe('zoom');
    expect(wheelIntent(mouse({ ctrlKey: true, ctrlDown: true }), 'scroll')).toBe('zoom');
    expect(wheelIntent(pad(), 'scroll')).toBe('pan');
    expect(wheelIntent(pinch(), 'scroll')).toBe('zoom');
    expect(wheelIntent(mouse())).toBe('pan'); // scroll is the default
  });
  it('zoom mode: a mouse wheel zooms with or without Cmd, Shift pans; a trackpad still pans and pinches', () => {
    expect(wheelIntent(mouse(), 'zoom')).toBe('zoom');
    expect(wheelIntent(mouse({ metaKey: true }), 'zoom')).toBe('zoom');
    expect(wheelIntent(mouse({ shiftKey: true }), 'zoom')).toBe('pan');
    expect(wheelIntent(pad(), 'zoom')).toBe('pan');
    expect(wheelIntent(pinch(), 'zoom')).toBe('zoom');
  });
  it('a list under the pointer scrolls unless the gesture zooms with a modifier', () => {
    const over = { overScrollable: true };
    expect(wheelIntent(mouse(over), 'scroll')).toBe('native');
    expect(wheelIntent(pad(over), 'scroll')).toBe('native');
    expect(wheelIntent(mouse({ ...over, metaKey: true }), 'scroll')).toBe('zoom');
    expect(wheelIntent(pinch(over), 'scroll')).toBe('zoom');
    // zoom mode: a plain mouse wheel over a list scrolls the list; Cmd zooms the board
    expect(wheelIntent(mouse(over), 'zoom')).toBe('native');
    expect(wheelIntent(mouse({ ...over, metaKey: true }), 'zoom')).toBe('zoom');
    expect(wheelIntent(mouse({ ...over, shiftKey: true }), 'zoom')).toBe('native');
    expect(wheelIntent(pinch(over), 'zoom')).toBe('zoom');
  });
});
