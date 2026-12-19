import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useControllable } from './controllable';

describe('useControllable', () => {
  it('stores state when uncontrolled and reports changes', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllable({ defaultValue: false, onChange }));
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
    expect(onChange).toHaveBeenCalledWith(true);
  });
  it('follows the controlled value and never stores its own', () => {
    const onChange = vi.fn();
    const { result, rerender } = renderHook(({ v }) => useControllable({ value: v, defaultValue: false, onChange }), {
      initialProps: { v: false },
    });
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(false);
    expect(onChange).toHaveBeenCalledWith(true);
    rerender({ v: true });
    expect(result.current[0]).toBe(true);
  });
  it('skips unchanged values', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllable({ defaultValue: 1, onChange }));
    act(() => result.current[1](1));
    expect(onChange).not.toHaveBeenCalled();
  });
});
