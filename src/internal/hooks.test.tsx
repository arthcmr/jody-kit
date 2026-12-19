import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFocusTrap, useRestoreFocus, useReturnFocus, getFocusable } from './focus';
import { useIsPhone, useMediaQuery } from './media';
import { mergeRefs } from './mergeRefs';
import { useOutsidePress } from './outside';
import { usePersistentState } from './persistent';
import { usePresence } from './presence';
import { useScrollLock } from './scrollLock';
import { browserStorage, memoryStorage } from './storage';
import { useEvent } from './useEvent';

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.dataset.reducedMotion = 'false';
});

describe('usePresence', () => {
  it('stays mounted during the exit and reports closing', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ open }) => usePresence(open, 100), { initialProps: { open: true } });
    expect(result.current).toEqual({ mounted: true, closing: false });
    rerender({ open: false });
    expect(result.current).toEqual({ mounted: true, closing: true });
    act(() => void vi.advanceTimersByTime(100));
    expect(result.current).toEqual({ mounted: false, closing: false });
  });
  it('unmounts at once with reduced motion', () => {
    document.documentElement.dataset.reducedMotion = 'true';
    const { result, rerender } = renderHook(({ open }) => usePresence(open, 100), { initialProps: { open: true } });
    rerender({ open: false });
    expect(result.current.mounted).toBe(false);
  });
});

describe('useMediaQuery', () => {
  it('is false where matchMedia is missing', () => {
    const original = window.matchMedia;
    // @ts-expect-error simulate an environment without matchMedia
    delete window.matchMedia;
    const { result } = renderHook(() => [useMediaQuery('(min-width: 1px)'), useIsPhone()]);
    expect(result.current).toEqual([false, false]);
    window.matchMedia = original;
  });
  it('follows a matchMedia list', () => {
    const listeners = new Set<() => void>();
    let matches = false;
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      media: q,
      get matches() {
        return matches;
      },
      addEventListener: (_: string, l: () => void) => listeners.add(l),
      removeEventListener: (_: string, l: () => void) => listeners.delete(l),
    })) as unknown as typeof window.matchMedia;
    const { result } = renderHook(() => useMediaQuery('(x)'));
    expect(result.current).toBe(false);
    matches = true;
    act(() => listeners.forEach((l) => l()));
    expect(result.current).toBe(true);
    window.matchMedia = original;
  });
});

function Trap({ isTop }: { isTop?: () => boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true, { delay: 0, isTop });
  return (
    <div ref={ref}>
      <button>first</button>
      <button>last</button>
    </div>
  );
}

describe('useFocusTrap', () => {
  it('focuses the first control and cycles Tab and Shift+Tab', () => {
    render(<Trap />);
    expect(screen.getByText('first')).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(screen.getByText('last')).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByText('first')).toHaveFocus();
  });
  it('does nothing while it is not the top layer', () => {
    render(<Trap isTop={() => false} />);
    screen.getByText('last').focus();
    const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });
  it('lists focusable elements, skipping disabled and hidden', () => {
    const root = document.createElement('div');
    const el = (tag: string, text: string, attrs: Record<string, string> = {}) => {
      const node = document.createElement(tag);
      node.textContent = text;
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      return node;
    };
    root.append(
      el('button', 'a'),
      el('button', 'b', { disabled: '' }),
      el('input', '', { type: 'hidden' }),
      el('a', 'c', { href: '#x' }),
      el('span', 'd', { tabindex: '0', hidden: '' }),
    );
    document.body.append(root);
    expect(getFocusable(root).map((e) => e.textContent)).toEqual(['a', 'c']);
    root.remove();
  });
});

function Inner({ mode, onClose }: { mode: 'restore' | 'return'; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useRestoreFocus(mode === 'restore');
  useReturnFocus(mode === 'return', ref);
  return (
    <div ref={ref}>
      <button onClick={onClose}>inside</button>
    </div>
  );
}

function Restore({ mode }: { mode: 'restore' | 'return' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>trigger</button>
      <button>other</button>
      {open && <Inner mode={mode} onClose={() => setOpen(false)} />}
    </>
  );
}

describe('focus return', () => {
  it('useRestoreFocus focuses the trigger again on close', async () => {
    render(<Restore mode="restore" />);
    const trigger = screen.getByText('trigger');
    trigger.focus();
    fireEvent.click(trigger);
    screen.getByText('inside').focus();
    fireEvent.click(screen.getByText('inside'));
    expect(trigger).toHaveFocus();
  });
  it('useReturnFocus does not steal focus that moved elsewhere', () => {
    render(<Restore mode="return" />);
    const trigger = screen.getByText('trigger');
    trigger.focus();
    fireEvent.click(trigger);
    screen.getByText('other').focus();
    fireEvent.click(screen.getByText('inside'));
    expect(screen.getByText('other')).toHaveFocus();
  });
  it('useReturnFocus returns focus when it was lost inside', () => {
    render(<Restore mode="return" />);
    const trigger = screen.getByText('trigger');
    trigger.focus();
    fireEvent.click(trigger);
    screen.getByText('inside').focus();
    fireEvent.click(screen.getByText('inside'));
    expect(trigger).toHaveFocus();
  });
});

function Outside({ onPress, isTop }: { onPress: () => void; isTop?: () => boolean }) {
  const a = useRef<HTMLDivElement>(null);
  const b = useRef<HTMLButtonElement>(null);
  useOutsidePress([a, b], onPress, { isTop });
  return (
    <>
      <div ref={a}>panel</div>
      <button ref={b}>anchor</button>
      <div data-jk-outside-ignore="">ignored</div>
      <div>elsewhere</div>
    </>
  );
}

describe('useOutsidePress', () => {
  it('fires for presses outside, not on the panel, anchor or ignored elements', () => {
    const onPress = vi.fn();
    render(<Outside onPress={onPress} />);
    fireEvent.pointerDown(screen.getByText('panel'));
    fireEvent.pointerDown(screen.getByText('anchor'));
    fireEvent.pointerDown(screen.getByText('ignored'));
    expect(onPress).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText('elsewhere'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('fires in the capture phase even when the target stops propagation', () => {
    const onPress = vi.fn();
    render(<Outside onPress={onPress} />);
    const el = screen.getByText('elsewhere');
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    fireEvent.pointerDown(el);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('only reacts while top', () => {
    const onPress = vi.fn();
    render(<Outside onPress={onPress} isTop={() => false} />);
    fireEvent.pointerDown(screen.getByText('elsewhere'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('useScrollLock', () => {
  it('locks and restores body overflow, reference counted', () => {
    document.body.style.overflow = 'auto';
    const a = renderHook(({ on }) => useScrollLock(on, { touchOnly: false }), { initialProps: { on: true } });
    const b = renderHook(({ on }) => useScrollLock(on, { touchOnly: false }), { initialProps: { on: true } });
    expect(document.body.style.overflow).toBe('hidden');
    a.rerender({ on: false });
    expect(document.body.style.overflow).toBe('hidden');
    b.rerender({ on: false });
    expect(document.body.style.overflow).toBe('auto');
  });
  it('does nothing on desktop when touch only (default)', () => {
    document.body.style.overflow = '';
    renderHook(() => useScrollLock(true));
    expect(document.body.style.overflow).toBe('');
  });
});

describe('small helpers', () => {
  it('mergeRefs sets callback and object refs', () => {
    const obj = { current: null as HTMLElement | null };
    const fn = vi.fn();
    const el = document.createElement('div');
    mergeRefs(obj, fn, null)(el);
    expect(obj.current).toBe(el);
    expect(fn).toHaveBeenCalledWith(el);
  });
  it('useEvent keeps a stable identity and calls the latest function', () => {
    const { result, rerender } = renderHook(({ n }) => useEvent(() => n), { initialProps: { n: 1 } });
    const first = result.current;
    rerender({ n: 2 });
    expect(result.current).toBe(first);
    expect(result.current()).toBe(2);
  });
  it('browserStorage reads and writes localStorage and survives a throwing store', () => {
    const s = browserStorage();
    s.set('jk-test', 'v');
    expect(localStorage.getItem('jk-test')).toBe('v');
    expect(s.get('jk-test')).toBe('v');
    s.remove('jk-test');
    expect(s.get('jk-test')).toBeNull();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => s.set('k', 'x')).not.toThrow();
    spy.mockRestore();
  });
  it('usePersistentState reads, writes JSON and accepts updaters', () => {
    const store = memoryStorage({ k: '[1]' });
    const { result } = renderHook(() => usePersistentState<number[]>(store, 'k', []));
    expect(result.current[0]).toEqual([1]);
    act(() => result.current[1]((p) => [...p, 2]));
    expect(store.get('k')).toBe('[1,2]');
  });
});
