/** The four states every data component renders. */
export interface States<T> {
  loading: { loading: true; data?: undefined };
  empty: { data: T };
  error: { message: string };
  ready: { data: T };
}

/**
 * Produces the four states for any generator call.
 * `asStates(() => fx.inbox(6))` gives `{ loading, empty: { data: [] }, error: { message }, ready: { data } }`.
 * `emptyValue` defaults to an empty array when the data is an array, else undefined.
 */
export function asStates<T>(gen: () => T, emptyValue?: T, message = 'Could not load this right now.'): States<T> {
  const ready = gen();
  const empty = emptyValue !== undefined ? emptyValue : ((Array.isArray(ready) ? [] : undefined) as T);
  return {
    loading: { loading: true },
    empty: { data: empty },
    error: { message },
    ready: { data: ready },
  };
}
