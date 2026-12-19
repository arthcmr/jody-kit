import { useMemo, type MutableRefObject, type Ref, type RefCallback } from 'react';

/** Assigns a value to a callback or object ref. */
export function setRef<T>(ref: Ref<T> | undefined | null, value: T | null): void {
  if (typeof ref === 'function') ref(value);
  else if (ref) (ref as MutableRefObject<T | null>).current = value;
}

/** Combines refs into one callback ref, so a component can keep its own ref and forward the caller's. */
export function mergeRefs<T>(...refs: Array<Ref<T> | undefined | null>): RefCallback<T> {
  return (value) => {
    for (const r of refs) setRef(r, value);
  };
}

/**
 * Memoized mergeRefs: the callback keeps its identity while the refs do, so React does not detach and re-attach the
 * element on every render (which would briefly null the refs during commit).
 */
export function useMergedRefs<T>(...refs: Array<Ref<T> | undefined | null>): RefCallback<T> {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => mergeRefs(...refs), refs);
}
