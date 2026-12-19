// A full-screen board scenario: one seeded fixture on a FullBoard, fitted to the screen, with the mini map and zoom
// controls (the mini map is hidden below 600 px by styles.css). The runtime is exposed as window.__pgScenario for the
// end-to-end specs, and `data-pg-ready` flips to "true" once the first fit has been drawn.
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { AnyWidgetDef, BoardRuntime, Box, InteractionSettings } from 'jody-kit/board';
import type { BoardFixture } from '../../fixtures/boards/build';
import { PlaygroundBoard, type PlaygroundBoardHandle } from '../board/PlaygroundBoard';
import { fitFree, useMedia } from '../pages/MasterBoard';

const FILL = { position: 'absolute', inset: 0 } as const;

export interface BoardScenarioProps {
  make: () => BoardFixture;
  /** Largest zoom of the first fit (default 0.9). */
  maxZoom?: number;
  /** Declarations for scenario-only item types. */
  extraWidgets?: readonly AnyWidgetDef[];
  /** Interaction settings on top of the scenario defaults. */
  settings?: Partial<InteractionSettings>;
  /** Ids shown at full strength; every other item is faded (Focus). */
  focusIds?: readonly string[];
  /** Screen layers over the board (they can read the runtime through the render prop). */
  children?: ReactNode | ((rt: BoardRuntime | null) => ReactNode);
  /** Called with each log line (card actions, links opened). */
  onLog?: (m: string) => void;
}

/**
 * On a phone the whole board fits at a size nobody can read, so the first view is the top left part of it, at most
 * `PHONE_SPAN` world units wide, as tall as the screen allows. Elsewhere the whole board fits.
 */
const PHONE_SPAN = 1300;
function phoneBox(rt: BoardRuntime): Box | null {
  const v = rt.camera.viewport();
  if (v.w >= 600) return null;
  const bs = rt
    .canvasOrder()
    .map((id) => rt.boxOf(id))
    .filter((x): x is NonNullable<typeof x> => !!x);
  if (!bs.length) return null;
  const x = Math.min(...bs.map((q) => q.x));
  const y = Math.min(...bs.map((q) => q.y));
  const w = Math.max(...bs.map((q) => q.x + q.w)) - x;
  const h = Math.max(...bs.map((q) => q.y + q.h)) - y;
  const bw = Math.min(w, PHONE_SPAN);
  return { x, y, w: bw, h: Math.min(h, (bw * (v.h - 176)) / (v.w - 48)) };
}

declare global {
  interface Window {
    __pgScenario?: BoardRuntime;
  }
}

export function BoardScenario({
  make,
  maxZoom = 0.9,
  extraWidgets,
  settings,
  focusIds,
  children,
  onLog,
}: BoardScenarioProps) {
  const fixture = useMemo(make, [make]);
  const coarse = useMedia('(pointer: coarse)');
  const [ready, setReady] = useState(false);
  const [rt, setRt] = useState<BoardRuntime | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const cfg = useMemo<Partial<InteractionSettings>>(
    () => ({ minZoom: 0.03, touch: coarse, ...settings }),
    [coarse, settings],
  );

  const onReady = useCallback(
    (r: BoardRuntime) => {
      setRt(r);
      window.__pgScenario = r;
      // the browser lays the board out first, then two frames let the fit settle
      requestAnimationFrame(() => {
        fitFree(r, phoneBox(r), { maxZoom });
        requestAnimationFrame(() => setReady(true));
      });
    },
    [maxZoom],
  );
  // set in the effect as well: under StrictMode the cleanup runs once right after mount
  useEffect(() => {
    if (rt) window.__pgScenario = rt;
    return () => {
      delete window.__pgScenario;
    };
  }, [rt]);
  const handle = useCallback(
    (m: string) => {
      setLog((l) => [m, ...l].slice(0, 5));
      onLog?.(m);
    },
    [onLog],
  );

  return (
    <div
      data-pg-scenario-root=""
      data-pg-scenario={fixture.id}
      data-pg-ready={ready ? 'true' : 'false'}
      data-pg-focus={focusIds ? '' : undefined}
      className="fixed inset-0 overflow-hidden bg-[var(--canvas)]"
    >
      {focusIds && (
        <style>{`[data-pg-focus] [data-jk="board-item"]:not(${focusIds.map((id) => `[data-id="${id}"]`).join('):not(')}) { opacity: 0.22; transition: none; }`}</style>
      )}
      <PlaygroundBoard
        items={fixture.items}
        settings={cfg}
        extraWidgets={extraWidgets}
        minimap={{ autoHide: false, className: 'pg-minimap' }}
        zoom
        onReady={onReady}
        onLog={handle}
        aria-label={fixture.title}
        style={FILL as CSSProperties}
      />
      <h1 className="sr-only">{fixture.title}</h1>
      <p className="sr-only" aria-live="polite" data-pg="log">
        {log[0] ?? ''}
      </p>
      {typeof children === 'function' ? children(rt) : children}
    </div>
  );
}

export type { PlaygroundBoardHandle };
