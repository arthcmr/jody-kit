import { createContext, useContext, type ReactNode } from 'react';
import { mql, PHONE_QUERY, useMediaQuery } from '../internal/media';

/** Layout class of the viewport: phone under 640 px, tablet 640 to 1023, desktop 1024 and up. */
export type Breakpoint = 'phone' | 'tablet' | 'desktop';

/** Media query of the desktop layout (docs/03 section 7). */
export const DESKTOP_QUERY = 'screen and (min-width: 1024px)';

const BreakpointContext = createContext<Breakpoint | null>(null);

/** Forces a layout class for everything below it (stories, tests, an embedded preview). AppShell provides one itself. */
export function BreakpointProvider({ value, children }: { value: Breakpoint | null; children?: ReactNode }) {
  return <BreakpointContext.Provider value={value}>{children}</BreakpointContext.Provider>;
}

/** Measures the viewport. Where `matchMedia` is missing (server, jsdom) it reports desktop. */
export function useViewportBreakpoint(): Breakpoint {
  const phone = useMediaQuery(PHONE_QUERY);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  if (mql(DESKTOP_QUERY) === null) return 'desktop';
  return phone ? 'phone' : desktop ? 'desktop' : 'tablet';
}

/** The layout class in force: an explicit `override`, else the nearest provider, else the viewport. */
export function useBreakpoint(override?: Breakpoint): Breakpoint {
  const ctx = useContext(BreakpointContext);
  const measured = useViewportBreakpoint();
  return override ?? ctx ?? measured;
}
