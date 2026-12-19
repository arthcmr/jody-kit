/** How Jody handles a write: act after a countdown, wait for a click, or only prepare. */
export type ChatAutonomy = 'auto' | 'ask' | 'suggest';

/** Names of the three modes. From jody-app tasks/autonomy.js. */
export const AUTONOMY_LABEL: Record<ChatAutonomy, string> = {
  auto: 'Just do it',
  ask: 'Ask first',
  suggest: 'Suggest only',
};
/** One-line explanation of each mode (the tooltip of the status text). */
export const AUTONOMY_HINT: Record<ChatAutonomy, string> = {
  auto: 'Jody acts after a 5 second countdown you can undo',
  ask: 'Jody prepares everything and waits for your click',
  suggest: 'Jody only prepares. Nothing leaves the board',
};
/** The mode a click on the autonomy chip moves to. */
export const AUTONOMY_NEXT: Record<ChatAutonomy, ChatAutonomy> = { auto: 'ask', ask: 'suggest', suggest: 'auto' };

/** Length of the undo countdown in ms. */
export const UNDO_MS = 5000;

/** Pure resolution rule: an earned trust rule for this kind of action wins, then the card's own mode, then the default. */
export function resolveAutonomy(
  trustedAuto: boolean,
  cardMode?: ChatAutonomy | null,
  defaultMode: ChatAutonomy = 'ask',
): ChatAutonomy {
  return trustedAuto ? 'auto' : cardMode || defaultMode;
}

/** Time source for the undo countdown. Inject a manual one in tests and stories. */
export interface SendClock {
  /** Current time in epoch ms. */
  now(): number;
  /** Starts a repeating callback; returns a handle for `clearInterval`. */
  setInterval(cb: () => void, ms: number): unknown;
  /** Stops a repeating callback. */
  clearInterval(handle: unknown): void;
}

/** The real clock. */
export const systemClock: SendClock = {
  now: () => Date.now(),
  setInterval: (cb, ms) => globalThis.setInterval(cb, ms),
  clearInterval: (h) => globalThis.clearInterval(h as ReturnType<typeof setInterval>),
};

/** A clock that only moves when `advance` is called. For tests and stories. */
export interface ManualClock extends SendClock {
  /** Moves time forward and runs due interval callbacks. */
  advance(ms: number): void;
}

/** Creates a {@link ManualClock} starting at `start`. */
export function createManualClock(start = 0): ManualClock {
  let t = start;
  let nextId = 1;
  const timers = new Map<number, { cb: () => void; ms: number; due: number }>();
  return {
    now: () => t,
    setInterval(cb, ms) {
      const id = nextId++;
      timers.set(id, { cb, ms, due: t + ms });
      return id;
    },
    clearInterval(h) {
      timers.delete(h as number);
    },
    advance(ms) {
      const end = t + ms;
      for (;;) {
        let next: { cb: () => void; ms: number; due: number } | null = null;
        for (const x of timers.values()) if (x.due <= end && (!next || x.due < next.due)) next = x;
        if (!next) break;
        t = next.due;
        next.due += next.ms;
        next.cb();
      }
      t = end;
    },
  };
}
