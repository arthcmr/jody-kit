import { isValidElement, type ReactNode } from 'react';

// Toast queue. `createToaster()` gives an isolated queue (use one per app or per test). The module also exports one
// default instance, `toast`, so `toast('Saved')` works with no provider mounted. That default is a deliberate, small
// module-level queue: it holds only the visible toasts and their timers, nothing else, and `<Toaster />` with no
// `toaster` prop renders it. Apps that want isolation (tests, microfrontends, several windows) create their own with
// `createToaster()` and pass it to `<Toaster toaster={...} />`.

/** Timer source. Inject a fake one in tests; the default uses the global timers and `Date.now`. */
export interface Clock {
  /** Schedules `fn` after `ms` and returns a handle for `clearTimeout`. */
  setTimeout(fn: () => void, ms: number): unknown;
  /** Cancels a timer from `setTimeout`. */
  clearTimeout(handle: unknown): void;
  /** Milliseconds, any origin. Used to work out how much of a paused timer is left. */
  now(): number;
}

/** The real clock. Looks the globals up on each call, so fake timers installed later still apply. */
export const systemClock: Clock = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
};

/** Tone: `default` is jody-app's plain pill with the Jody icon; the others show a small leading glyph. */
export type ToastTone = 'default' | 'success' | 'error' | 'info';

/** Why a toast left: timer ran out, close button or `dismiss()`, action pressed, `clear()`, or an update with the same id. */
export type ToastDismissReason = 'timeout' | 'dismiss' | 'action' | 'clear' | 'replaced';

/** Action button, for example Undo. Pressing it dismisses the toast first, then calls `onClick`. */
export interface ToastAction {
  /** Button text. */
  label: string;
  /** Called after the toast is dismissed. */
  onClick: () => void;
}

/** What `toast()` takes. A plain string or node is shorthand for `{ title }`. */
export interface ToastOptions {
  /** Pass an id to update a toast in place (restarts its timer) instead of adding another. */
  id?: string;
  /** Main line, shown in semibold. */
  title: ReactNode;
  /** Second line, smaller and muted. */
  body?: ReactNode;
  /** Tone. Defaults to `default`. */
  tone?: ToastTone;
  /** Replaces the leading glyph (the Jody icon, or the tone glyph). */
  icon?: ReactNode;
  /** Optional action such as Undo. */
  action?: ToastAction;
  /** Milliseconds on screen. Defaults to 5200, or 8000 with an action (as jody-app). `Infinity` keeps it until dismissed. */
  duration?: number;
  /** Called once when the toast leaves, with the reason. */
  onDismiss?: (reason: ToastDismissReason) => void;
}

/** A toast in the queue, with defaults filled in. */
export interface ToastItem {
  /** Unique id. */
  id: string;
  /** Main line. */
  title: ReactNode;
  /** Second line. */
  body?: ReactNode;
  /** Tone. */
  tone: ToastTone;
  /** Leading glyph override. */
  icon?: ReactNode;
  /** Action button. */
  action?: ToastAction;
  /** Milliseconds on screen, `Infinity` for none. */
  duration: number;
  /** Leave callback. */
  onDismiss?: (reason: ToastDismissReason) => void;
}

/** The queue API. */
export interface Toaster {
  /** Shows a toast and returns its id. */
  toast(message: ReactNode | ToastOptions): string;
  /** Same as `toast` with `tone: 'success'`. */
  success(message: ReactNode | ToastOptions): string;
  /** Same as `toast` with `tone: 'error'`. */
  error(message: ReactNode | ToastOptions): string;
  /** Same as `toast` with `tone: 'info'`. */
  info(message: ReactNode | ToastOptions): string;
  /** Removes one toast (visible or still waiting). */
  dismiss(id: string): void;
  /** Removes all toasts. */
  clear(): void;
  /** Freezes the timers of the visible toasts (hover, focus). Time already spent is kept. */
  pause(): void;
  /** Restarts the timers with what was left. */
  resume(): void;
  /** How many toasts are visible at once. The rest wait in order. Default 3. */
  setMax(max: number): void;
  /** Number of toasts waiting for room. */
  getPending(): number;
  /** Listens for changes to the visible list. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** The visible toasts, oldest first. The array identity changes only when the list does. */
  getToasts(): readonly ToastItem[];
}

/** Options of `createToaster`. */
export interface ToasterOptions {
  /** Timer source (tests inject a fake). */
  clock?: Clock;
  /** Visible toasts at once. Default 3. */
  max?: number;
}

/** Default duration in ms (jody-app lib/ui.js: 5200, or 8000 with an action). */
export function defaultDuration(hasAction: boolean): number {
  return hasAction ? 8000 : 5200;
}

function toOptions(message: ReactNode | ToastOptions, tone?: ToastTone): ToastOptions {
  const isOptions =
    typeof message === 'object' &&
    message !== null &&
    !isValidElement(message) &&
    !Array.isArray(message) &&
    'title' in message;
  const o = isOptions ? (message as ToastOptions) : { title: message as ReactNode };
  return tone && !o.tone ? { ...o, tone } : o;
}

interface Timer {
  remaining: number;
  handle?: unknown;
  startedAt?: number;
}

/** Creates an isolated toast queue. */
export function createToaster({ clock = systemClock, max: initialMax = 3 }: ToasterOptions = {}): Toaster {
  let items: ToastItem[] = [];
  let max = Math.max(1, Math.floor(initialMax));
  let visible: readonly ToastItem[] = [];
  let paused = false;
  let seq = 0;
  const timers = new Map<string, Timer>();
  const listeners = new Set<() => void>();

  const stop = (id: string) => {
    const t = timers.get(id);
    if (t?.handle !== undefined) clock.clearTimeout(t.handle);
    timers.delete(id);
  };

  /** Starts, freezes or leaves alone each timer, so it matches what is visible and whether we are paused. */
  const syncTimers = () => {
    const vis = items.slice(0, max);
    const live = new Set(vis.map((i) => i.id));
    for (const id of [...timers.keys()]) if (!live.has(id)) stop(id);
    for (const item of vis) {
      if (!Number.isFinite(item.duration)) continue;
      let t = timers.get(item.id);
      if (!t) timers.set(item.id, (t = { remaining: item.duration }));
      if (paused && t.handle !== undefined) {
        clock.clearTimeout(t.handle);
        t.remaining = Math.max(0, t.remaining - (clock.now() - (t.startedAt ?? clock.now())));
        t.handle = undefined;
      } else if (!paused && t.handle === undefined) {
        const id = item.id;
        t.startedAt = clock.now();
        t.handle = clock.setTimeout(() => dismiss(id, 'timeout'), t.remaining);
      }
    }
  };

  const commit = () => {
    syncTimers();
    const next = items.slice(0, max);
    const same = next.length === visible.length && next.every((x, i) => x === visible[i]);
    if (same) return;
    visible = next;
    listeners.forEach((l) => l());
  };

  function dismiss(id: string, reason: ToastDismissReason = 'dismiss') {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    stop(id);
    items = items.filter((i) => i.id !== id);
    commit();
    item.onDismiss?.(reason);
  }

  function add(message: ReactNode | ToastOptions, tone?: ToastTone): string {
    const o = toOptions(message, tone);
    const id = o.id ?? `toast-${++seq}`;
    const item: ToastItem = {
      id,
      title: o.title,
      body: o.body,
      tone: o.tone ?? 'default',
      icon: o.icon,
      action: o.action,
      duration: o.duration ?? defaultDuration(!!o.action),
      onDismiss: o.onDismiss,
    };
    const at = items.findIndex((i) => i.id === id);
    if (at >= 0) {
      const old = items[at]!;
      stop(id);
      items = items.map((i, n) => (n === at ? item : i));
      commit();
      old.onDismiss?.('replaced');
    } else {
      items = [...items, item];
      commit();
    }
    return id;
  }

  return {
    toast: (m) => add(m),
    success: (m) => add(m, 'success'),
    error: (m) => add(m, 'error'),
    info: (m) => add(m, 'info'),
    dismiss: (id) => dismiss(id),
    clear: () => {
      const old = items;
      for (const i of old) stop(i.id);
      items = [];
      commit();
      old.forEach((i) => i.onDismiss?.('clear'));
    },
    pause: () => {
      paused = true;
      syncTimers();
    },
    resume: () => {
      paused = false;
      syncTimers();
    },
    setMax: (n) => {
      const m = Math.max(1, Math.floor(n) || 1);
      if (m === max) return;
      max = m;
      commit();
    },
    getPending: () => Math.max(0, items.length - max),
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getToasts: () => visible,
  };
}

/** The default toaster's callable face: `toast('Saved')`, `toast.success(...)`, `toast.dismiss(id)`. */
export type ToastFunction = ((message: ReactNode | ToastOptions) => string) &
  Pick<Toaster, 'success' | 'error' | 'info' | 'dismiss' | 'clear'>;

/** The queue behind the default `toast`. `<Toaster />` renders it when given no `toaster` prop. */
export const defaultToaster: Toaster = createToaster();

/** Shows a toast on the default queue. Works with no provider. See the note at the top of this file. */
export const toast: ToastFunction = Object.assign(
  (message: ReactNode | ToastOptions) => defaultToaster.toast(message),
  {
    success: defaultToaster.success,
    error: defaultToaster.error,
    info: defaultToaster.info,
    dismiss: defaultToaster.dismiss,
    clear: defaultToaster.clear,
  },
);
