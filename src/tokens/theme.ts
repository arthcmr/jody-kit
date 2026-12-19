/** A concrete theme applied to <html> through `data-theme`. */
export type Theme = 'light' | 'dark';
/** A user preference: a theme, or follow the OS. */
export type ThemePreference = Theme | 'system';
/** Accent family, applied through `data-accent` (blue is the default and writes no attribute). */
export type Accent = 'blue' | 'orange';
/** Canvas tint, applied through `data-canvas` (default writes no attribute). */
export type Canvas = 'default' | 'warm';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Resolves a preference to a concrete theme. `system` reads the OS setting (light when unavailable). */
export function resolveTheme(pref: ThemePreference): Theme {
  if (pref !== 'system') return pref;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

/** Options for `applyTheme`. Omitted keys are left as they are. */
export interface ApplyThemeOptions {
  /** Accent family. */
  accent?: Accent;
  /** Canvas tint. */
  canvas?: Canvas;
  /** Element to write to. Defaults to `document.documentElement`. */
  root?: HTMLElement;
}

/** Writes `data-theme` ("light" or "dark") (and optionally `data-accent`, `data-canvas`) on <html>, the same attributes jody-app uses. */
export function applyTheme(pref: ThemePreference, opts: ApplyThemeOptions = {}): Theme {
  const theme = resolveTheme(pref);
  if (typeof document === 'undefined') return theme;
  const root = opts.root ?? document.documentElement;
  // jody-app writes data-theme="light" or "dark" (lib/theme.js); tokens only key off 'dark'.
  root.setAttribute('data-theme', theme);
  if (opts.accent) {
    if (opts.accent === 'blue') root.removeAttribute('data-accent');
    else root.setAttribute('data-accent', opts.accent);
  }
  if (opts.canvas) {
    if (opts.canvas === 'default') root.removeAttribute('data-canvas');
    else root.setAttribute('data-canvas', opts.canvas);
  }
  return theme;
}

/** Calls `onChange` when the OS theme changes. Returns a function that stops watching. */
export function watchSystemTheme(onChange: (theme: Theme) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia(DARK_QUERY);
  const on = () => onChange(mq.matches ? 'dark' : 'light');
  mq.addEventListener('change', on);
  return () => mq.removeEventListener('change', on);
}
