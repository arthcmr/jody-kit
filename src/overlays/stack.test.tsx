import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  BASE_Z,
  Z_STEP,
  createOverlayStack,
  layerZ,
  overlayStack,
  useLayerEscape,
  useOverlayFloor,
  useOverlayLayer,
} from './stack';

describe('overlay stack arithmetic', () => {
  it('is 50 plus 10 per layer', () => {
    expect(BASE_Z).toBe(50);
    expect(Z_STEP).toBe(10);
    expect([0, 1, 4].map(layerZ)).toEqual([50, 60, 90]);
    expect(layerZ(-3)).toBe(50);
  });
  it('push, remove, isTop, indexOf, re-push moves to top', () => {
    const s = createOverlayStack();
    s.push('a');
    s.push('b');
    expect(s.indexOf('b')).toBe(1);
    expect(s.isTop('b')).toBe(true);
    s.push('a');
    expect(s.top()).toBe('a');
    expect(s.zOf('a')).toBe(60);
    s.remove('a');
    expect(s.size()).toBe(1);
    expect(s.zOf()).toBe(60);
  });
  it('floors raise a layer and everything above it', () => {
    const s = createOverlayStack();
    s.push('sheet', { floor: 80 });
    s.push('dialog');
    expect(s.zOf('sheet')).toBe(80);
    expect(s.zOf('dialog')).toBe(90);
    expect(s.zOf()).toBe(100);
  });
  it('notifies subscribers', () => {
    const s = createOverlayStack();
    const l = vi.fn();
    const off = s.subscribe(l);
    s.push('a');
    s.remove('a');
    s.remove('a');
    off();
    s.push('b');
    expect(l).toHaveBeenCalledTimes(2);
  });
});

function Raise({ active }: { active: boolean }) {
  // Exactly what jody-app's settings/bits.jsx useRaiseOverlays does.
  useOverlayLayer(active);
  useOverlayLayer(active);
  useOverlayLayer(active);
  useOverlayLayer(active);
  return null;
}

describe('useOverlayLayer (global stack)', () => {
  it('registers while active and lands the next layer on top', () => {
    const { result, rerender, unmount } = renderHook(({ on }) => useOverlayLayer(on), { initialProps: { on: true } });
    expect(overlayStack.size()).toBe(1);
    expect(result.current.zIndex).toBe(50);
    expect(result.current.isTop()).toBe(true);
    rerender({ on: false });
    expect(overlayStack.size()).toBe(0);
    unmount();
  });
  it('four calls in one component lift the next dialog to z 90', () => {
    const r = render(<Raise active />);
    expect(overlayStack.size()).toBe(4);
    const { result } = renderHook(() => useOverlayLayer(true));
    expect(result.current.zIndex).toBe(90);
    r.unmount();
    expect(result.current.zIndex).toBe(50);
  });
  it('useOverlayFloor(90) gives the same result explicitly', () => {
    const floor = renderHook(() => useOverlayFloor(90));
    const { result } = renderHook(() => useOverlayLayer(true));
    expect(result.current.zIndex).toBe(90);
    floor.unmount();
  });
});

describe('useLayerEscape', () => {
  it('fires for the top layer only, on the document in the bubble phase, and respects defaultPrevented', () => {
    const lower = vi.fn();
    const upper = vi.fn();
    const a = renderHook(() => {
      const l = useOverlayLayer(true);
      useLayerEscape(l, true, lower);
    });
    const b = renderHook(() => {
      const l = useOverlayLayer(true);
      useLayerEscape(l, true, upper);
    });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(upper).toHaveBeenCalledTimes(1);
    expect(lower).not.toHaveBeenCalled();
    const prevented = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    prevented.preventDefault();
    document.body.dispatchEvent(prevented);
    expect(upper).toHaveBeenCalledTimes(1);
    b.unmount();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(lower).toHaveBeenCalledTimes(1);
    a.unmount();
  });
  it('does not fire when a capture listener on window stops propagation (the app shield)', () => {
    const onEsc = vi.fn();
    const shield = (e: KeyboardEvent) => {
      if (e.key === 'Escape') e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', shield, true);
    const h = renderHook(() => {
      const l = useOverlayLayer(true);
      useLayerEscape(l, true, onEsc);
    });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onEsc).not.toHaveBeenCalled();
    window.removeEventListener('keydown', shield, true);
    act(() => h.unmount());
  });
});
