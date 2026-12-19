import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { cx } from '../internal/cx';
import { prefersReducedMotion } from '../internal/motion';
import { CursorArrow } from './CursorArrow';
import { CursorSim, seededRng, type PathOptions, type Rng, type Vec } from './cursorEngine';

/** The slice of a board runtime the cursor reads, typed structurally so the agent module never imports the board. */
export interface AgentRuntimeLike {
  camera: {
    /** Maps a world point to the cursor's offset-parent coordinates. */
    worldToScreen(p: Vec): Vec;
  };
  /** The world-space box of an item, or null when it is unknown. */
  boxOf(id: string): { x: number; y: number; w: number; h: number } | null | undefined;
  /** Optional: called with a listener that fires when the camera changes, returning an unsubscribe. Keeps an idle cursor glued to the board while it pans. */
  subscribe?(listener: () => void): () => void;
}

/** A move target: a point, or an item on the board (needs `runtime`). */
export type AgentTarget = Vec | { itemId: string };

/** Options for `moveTo`. */
export interface AgentMoveOptions extends Omit<PathOptions, 'velocity' | 'rng'> {
  /** Offset added to the target point (for example a few px of jitter so it does not land dead center). */
  offset?: Vec;
}

/** The imperative handle of {@link AgentCursor}. */
export interface AgentCursorHandle {
  /** Travels to a point (or `{ itemId }`) along a curved path. Resolves on arrival; a newer `moveTo` resolves the older one. */
  moveTo(target: AgentTarget, opts?: AgentMoveOptions): Promise<void>;
  /** Presses the arrow and plays the click ripple. Resolves after the press. */
  click(): Promise<void>;
  /** Shows a speech tooltip next to the cursor for `ms` (default 2600; 0 keeps it until the next call). Resolves when it hides. */
  say(text: string, ms?: number): Promise<void>;
  /** Shows the label with `text`; `null` hides it. An empty string shows the default status ("Thinking…"). */
  setStatus(text: string | null): void;
  /** Fades the cursor in. */
  show(): void;
  /** Fades the cursor out. */
  hide(): void;
  /** The current position in the cursor's coordinate space (world space when a `runtime` or `transform` is used). */
  getPosition(): Vec;
}

/** Props for {@link AgentCursor}. */
export interface AgentCursorProps {
  /** Accessible name of the label and the arrow button. Default "Jody". */
  name?: string;
  /** Ripple colour, and a flat arrow colour for another presence (any CSS colour). Default: the orange-to-yellow arrow and the `--jody` ripple. */
  color?: string;
  /** Icon in the label before the status. Default is the three-dot mark. */
  icon?: ReactNode;
  /** Visible strings. */
  labels?: { /** Status shown when none is given. Default "Thinking…". */ thinking?: string };
  /** Start position, in the cursor's coordinate space. Default 0,0. */
  initialPosition?: Vec;
  /** Initial status; see `setStatus`. */
  status?: string | null;
  /** Start hidden. Default false. */
  hidden?: boolean;
  /** Maps the cursor's world coordinates to offset-parent pixels. Use it inside a board; `runtime` supplies it for you. */
  transform?: (world: Vec) => Vec;
  /** A board runtime (structural): gives `transform` and makes `moveTo({ itemId })` work. */
  runtime?: AgentRuntimeLike;
  /** Seed for the path randomness, so a move is reproducible. Default random. */
  seed?: number;
  /** Force reduced motion on or off. Default follows the user's setting. */
  reducedMotion?: boolean;
  /** Called when the arrow is clicked. Makes the arrow interactive. */
  onActivate?: () => void;
  /** Text of the hover tooltip. Default is the name. */
  tooltip?: string;
  /** Extra classes on the root, merged last. */
  className?: string;
  /** Extra inline style on the root. */
  style?: CSSProperties;
}

const SAY_MS = 2600;
const RIPPLE_MS = 600;

/**
 * Jody's cursor (D-96): an orange-to-yellow arrow driven by a spring along curved paths, a black label with the status and a turning rainbow ring, a speech tooltip and a click ripple.
 * Absolutely positioned inside its offset parent. Drive it through the ref handle; the loop runs only while it moves.
 */
export const AgentCursor = forwardRef<AgentCursorHandle, AgentCursorProps>(function AgentCursor(
  {
    name = 'Jody',
    color,
    icon,
    labels,
    initialPosition,
    status: statusProp = null,
    hidden = false,
    transform,
    runtime,
    seed,
    reducedMotion,
    onActivate,
    tooltip,
    className,
    style,
  },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const rotRef = useRef<HTMLSpanElement>(null);
  const simRef = useRef<CursorSim | null>(null);
  if (!simRef.current) {
    const rng: Rng | undefined = seed === undefined ? undefined : seededRng(seed);
    simRef.current = new CursorSim({ start: initialPosition, rng });
  }
  const sim = simRef.current;

  const [status, setStatusState] = useState<string | null>(statusProp);
  const [said, setSaid] = useState<string | null>(null);
  const [visible, setVisible] = useState(!hidden);
  const [hover, setHover] = useState(false);
  const [ripples, setRipples] = useState<number[]>([]);

  const rawMap = useRef<(p: Vec) => Vec>((p) => p);
  rawMap.current = transform ?? (runtime ? (p) => runtime.camera.worldToScreen(p) : (p) => p);
  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  const raf = useRef<number | null>(null);
  const last = useRef(0);
  const pending = useRef<{ resolve: () => void; timer: ReturnType<typeof setTimeout> } | null>(null);
  const waits = useRef(new Set<{ timer: ReturnType<typeof setTimeout>; resolve: () => void }>());
  const sayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const disposed = useRef(false);
  const rippleId = useRef(0);

  const render = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const s = rawMap.current(sim.pos);
    el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0)`;
    if (rotRef.current) rotRef.current.style.transform = `rotate(${sim.tilt.toFixed(2)}deg)`;
  }, [sim]);

  const settlePending = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    clearTimeout(p.timer);
    p.resolve();
  }, []);

  const frame = useCallback(
    function tick(now: number) {
      raf.current = null;
      if (disposed.current) return;
      const dt = last.current ? now - last.current : 16;
      last.current = now;
      const { arrived } = sim.advance(dt);
      render();
      if (arrived) settlePending();
      if (!sim.idle) raf.current = requestAnimationFrame(tick);
      else last.current = 0;
    },
    [sim, render, settlePending],
  );

  const wake = useCallback(() => {
    if (raf.current === null && !disposed.current) {
      last.current = 0;
      raf.current = requestAnimationFrame(frame);
    }
  }, [frame]);

  const later = useCallback((ms: number) => {
    return new Promise<void>((resolve) => {
      const entry = {
        resolve,
        timer: setTimeout(() => {
          waits.current.delete(entry);
          resolve();
        }, ms),
      };
      waits.current.add(entry);
    });
  }, []);

  const resolveTarget = useCallback((target: AgentTarget, offset?: Vec): Vec => {
    let p: Vec;
    if ('itemId' in target) {
      const box = runtimeRef.current?.boxOf(target.itemId);
      if (!runtimeRef.current) throw new Error('AgentCursor: moveTo({ itemId }) needs a runtime prop');
      if (!box) throw new Error(`AgentCursor: unknown item "${target.itemId}"`);
      p = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    } else {
      p = { x: target.x, y: target.y };
    }
    return offset ? { x: p.x + offset.x, y: p.y + offset.y } : p;
  }, []);

  useImperativeHandle(
    ref,
    (): AgentCursorHandle => ({
      moveTo(target, opts = {}) {
        let to: Vec;
        try {
          to = resolveTarget(target, opts.offset);
        } catch (e) {
          return Promise.reject(e);
        }
        settlePending();
        const reduced = reducedRef.current ?? prefersReducedMotion();
        if (reduced) {
          sim.setPosition(to);
          render();
          const el = rootRef.current;
          if (el && typeof el.animate === 'function')
            el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
          return Promise.resolve();
        }
        const path = sim.moveTo(to, opts);
        return new Promise<void>((resolve) => {
          // a background tab pauses rAF: never let a choreography hang on it
          const timer = setTimeout(() => {
            if (!pending.current || pending.current.resolve !== resolve) return;
            pending.current = null;
            sim.snap();
            render();
            resolve();
          }, path.dur + 900);
          pending.current = { resolve, timer };
          wake();
        });
      },
      async click() {
        const el = rootRef.current;
        if (!el || disposed.current) return;
        el.setAttribute('data-pressed', '');
        const id = ++rippleId.current;
        setRipples((r) => [...r, id]);
        void later(RIPPLE_MS).then(() => setRipples((r) => r.filter((x) => x !== id)));
        await later(150);
        rootRef.current?.removeAttribute('data-pressed');
        await later(90);
      },
      say(text, ms = SAY_MS) {
        if (sayTimer.current) clearTimeout(sayTimer.current);
        setSaid(text);
        if (ms <= 0) return Promise.resolve();
        return later(ms).then(() => setSaid((s) => (s === text ? null : s)));
      },
      setStatus: (text) => setStatusState(text),
      show: () => setVisible(true),
      hide: () => setVisible(false),
      getPosition: () => ({ x: sim.pos.x, y: sim.pos.y }),
    }),
    [sim, render, wake, later, resolveTarget, settlePending],
  );

  // keep an idle cursor glued to a panning board, and follow a changed transform
  useLayoutEffect(() => {
    render();
  });
  useEffect(() => {
    const unsub = runtime?.subscribe?.(render);
    return () => unsub?.();
  }, [runtime, render]);

  // dispose: stop the loop, settle everything pending
  useEffect(() => {
    disposed.current = false;
    const timers = waits.current;
    return () => {
      disposed.current = true;
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      raf.current = null;
      settlePending();
      for (const w of timers) {
        clearTimeout(w.timer);
        w.resolve();
      }
      timers.clear();
      if (sayTimer.current) clearTimeout(sayTimer.current);
    };
  }, [settlePending]);

  const pill = status !== null;
  const tip = said ?? (hover && !pill ? (tooltip ?? name) : null);
  const rootStyle: CSSProperties = { ...style, ...(color ? ({ '--jk-agent-color': color } as CSSProperties) : null) };

  return (
    <div
      ref={rootRef}
      data-jk="agent-cursor"
      data-name={name}
      data-visible={visible ? '' : undefined}
      data-color={color ? '' : undefined}
      className={cx('jk-agent-cursor', className)}
      style={rootStyle}
    >
      <div className="jk-agent-body">
        {onActivate && (
          <button
            type="button"
            data-jk-part="hit"
            className="jk-agent-hit focus-ring"
            aria-label={name}
            tabIndex={visible ? 0 : -1}
            onPointerEnter={() => setHover(true)}
            onPointerLeave={() => setHover(false)}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onActivate();
            }}
          />
        )}
        <span ref={rotRef} data-jk-part="rot" className="jk-agent-rot">
          <CursorArrow data-jk-part="arrow" className="jk-agent-arrow" />
        </span>
        {pill && (
          <span data-jk-part="pill" role="status" aria-label={name} className="jk-agent-think anim-fade-up">
            <span className="jk-agent-glow" aria-hidden>
              <span className="jk-agent-rainbow" />
            </span>
            <span className="jk-agent-rainbow jk-agent-ring" aria-hidden />
            <span className="jk-agent-label">
              {icon ?? <DotsMark />}
              <span className="jk-agent-status">{status || (labels?.thinking ?? 'Thinking…')}</span>
            </span>
          </span>
        )}
        {tip && (
          <span data-jk-part="tooltip" className="jk-agent-tip anim-fade-up">
            {tip}
          </span>
        )}
        {ripples.map((id) => (
          <span key={id} data-jk-part="ripple" className="jk-ripple" />
        ))}
      </div>
    </div>
  );
});

function DotsMark() {
  return (
    <svg width={12} height={10.5} viewBox="0 0 24 21" fill="none" className="jk-agent-dots" aria-hidden>
      <circle cx="11" cy="3" r="3" />
      <circle cx="3" cy="13" r="3" />
      <circle cx="19" cy="16" r="5" />
    </svg>
  );
}
