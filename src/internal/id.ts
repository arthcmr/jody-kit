import { useId } from 'react';

/** Stable id for ARIA wiring: returns `provided` when given, else a React-generated id with an optional prefix. */
export function useStableId(provided?: string, prefix = 'jk'): string {
  const generated = useId();
  return provided ?? `${prefix}-${generated.replace(/:/g, '')}`;
}
