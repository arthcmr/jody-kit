import { systemClock, type Clock } from './toastQueue';

/** What a bubble is doing. Derived from `text` and `streaming` unless set: no text yet is `thinking`. */
export type BubbleStatus = 'thinking' | 'streaming' | 'done' | 'error';

/** One bubble in the store. */
export interface BubbleItem {
  /** Unique id. */
  id: string;
  /** Text so far (grows while streaming). */
  text: string;
  /** True while text is still arriving: the close button is hidden and no timer runs. */
  streaming: boolean;
  /** Explicit status; leave unset to derive it. */
  status?: BubbleStatus;
}

/** Options of `say`. */
export interface SayOptions {
  /** Milliseconds on screen once not streaming. Default 6500 (jody-app). `Infinity` keeps it. */
  ms?: number;
  /** Open the bubble as streaming: it stays until `update` ends it. */
  streaming?: boolean;
  /** Explicit status. */
  status?: BubbleStatus;
}

/** What `update` may change. */
export type BubblePatch = Partial<Pick<BubbleItem, 'text' | 'streaming' | 'status'>>;

/** The bubble store (jody-app lib/ui.js: say, updateBubble, dismissBubble, clearBubbles). */
export interface BubbleStore {
  /** Shows a bubble and returns its id. `say('', { streaming: true })` opens one that `update` fills in. */
  say(text: string, options?: SayOptions): string;
  /** Changes a bubble. Pass `{ ms }` to end it after that long (use it when the stream finishes). */
  update(id: string, patch: BubblePatch | ((b: BubbleItem) => BubblePatch), options?: { ms?: number }): void;
  /** Removes one bubble. */
  dismiss(id: string): void;
  /** Removes all bubbles. */
  clear(): void;
  /** Listens for changes. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Current bubbles, oldest first. Identity changes only when the list does. */
  getBubbles(): readonly BubbleItem[];
}

/** Options of `createBubbles`. */
export interface BubbleStoreOptions {
  /** Timer source (tests inject a fake). */
  clock?: Clock;
  /** How many bubbles stay at once; the oldest goes first. Default 2 (jody-app). */
  max?: number;
}

/** Derives the status of a bubble. */
export function bubbleStatus(b: Pick<BubbleItem, 'text' | 'streaming' | 'status'>): BubbleStatus {
  return b.status ?? (!b.text ? 'thinking' : b.streaming ? 'streaming' : 'done');
}

/** Creates an isolated bubble store. */
export function createBubbles({ clock = systemClock, max = 2 }: BubbleStoreOptions = {}): BubbleStore {
  let list: readonly BubbleItem[] = [];
  let seq = 0;
  const timers = new Map<string, unknown>();
  const listeners = new Set<() => void>();
  const set = (next: readonly BubbleItem[]) => {
    list = next;
    listeners.forEach((l) => l());
  };
  const stop = (id: string) => {
    if (timers.has(id)) clock.clearTimeout(timers.get(id));
    timers.delete(id);
  };
  const end = (id: string, ms: number) => {
    stop(id);
    if (!Number.isFinite(ms)) return;
    timers.set(
      id,
      clock.setTimeout(() => {
        timers.delete(id);
        set(list.filter((b) => b.id !== id));
      }, ms),
    );
  };
  return {
    say(text, { ms = 6500, streaming = false, status } = {}) {
      const id = `bubble-${++seq}`;
      const room = Math.max(1, max) - 1;
      const keep = room > 0 ? list.slice(-room) : [];
      for (const b of list) if (!keep.includes(b)) stop(b.id);
      set([...keep, { id, text, streaming, status }]);
      if (!streaming) end(id, ms);
      return id;
    },
    update(id, patch, { ms } = {}) {
      if (!list.some((b) => b.id === id)) return;
      set(list.map((b) => (b.id === id ? { ...b, ...(typeof patch === 'function' ? patch(b) : patch) } : b)));
      if (ms) end(id, ms);
    },
    dismiss(id) {
      stop(id);
      set(list.filter((b) => b.id !== id));
    },
    clear() {
      for (const b of list) stop(b.id);
      set([]);
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getBubbles: () => list,
  };
}
