// <Board>: the canvas. Creates one runtime per instance (no singletons), renders the grid, the world (items, guides,
// drafts) and the screen layers (band, overlay, children), and attaches the camera, the pointer session and the keys.
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { BoardStore, Camera, InteractionSettings, Item, Txn } from '../core/types';
import { resolveSettings, type SettingsInput } from '../core/model';
import { pathOf, type WheelMode } from '../core/geometry';
import { createBoardRuntime, type BoardController, type DragMode, type ToolTypes } from './createRuntime';
import { createControlledStore, type ControlledStore } from './controlled';
import { attachSession, type SessionHandle } from './session';
import { attachKeys, installActions } from './keys';
import { DEFAULT_KEYMAP, type KeyBinding } from './keymap';
import { DEFAULT_LABELS, type BoardLabels } from './labels';
import { BoardContext, useSessionSlice } from './context';
import { BoardItem } from './BoardItem';
import type { AnyWidgetDef } from './defs';
import type { BoardCallbacks, BoardRuntime, Tool } from './runtime';

export interface BoardProps {
  /** The data. Give a store, or the controlled trio `items` + `order` + `onChange`. */
  store?: BoardStore;
  items?: readonly Item[] | Readonly<Record<string, Item>>;
  order?: readonly string[];
  /** Controlled mode: every transaction. Apply it and pass the next `items` back. */
  onChange?: (txn: Txn) => void;
  widgets: readonly AnyWidgetDef[];
  /** Partial settings over the defaults, or a resolved object. */
  settings?: SettingsInput | InteractionSettings;
  callbacks?: BoardCallbacks;
  /** Controlled tool. */
  tool?: Tool;
  onToolChange?: (tool: Tool) => void;
  /** Starting camera (uncontrolled). */
  defaultCamera?: Camera;
  /** Controlled camera: the board moves to it whenever it changes. */
  camera?: Camera;
  /** Which widget types the creation tools add. */
  toolTypes?: ToolTypes;
  /** Look and pan only. */
  readOnly?: boolean;
  /**
   * What a click and drag on the empty board does (D-96, Settings > Canvas > Click and drag). 'select' (default): a
   * selection band; Space, the hand tool or the middle button pan. 'pan': the drag moves the board and holding Shift or
   * Cmd selects instead. Either way a drag on the empty inside of a zone (a section, a template, Links, the calendar)
   * selects what is in it, and a click there selects an unlocked section. Changes apply at once.
   */
  dragMode?: DragMode;
  /**
   * What the mouse wheel does (D-101, D-111, Settings > Canvas > Mouse wheel). 'scroll' (default): the wheel moves the
   * board, Cmd or Ctrl zooms. 'zoom': a mouse wheel zooms at the pointer with or without Cmd, Shift + wheel moves the
   * board. A trackpad always moves the board with two fingers and zooms with a pinch, and a list under the pointer
   * still scrolls. Changes apply at once.
   */
  wheelMode?: WheelMode;
  /** Key bindings. Default DEFAULT_KEYMAP. */
  keymap?: readonly KeyBinding[];
  /** UI strings (Txn labels, menu, errors). */
  labels?: Partial<BoardLabels>;
  className?: string;
  style?: CSSProperties;
  /** Accessible name of the board. Default "Board". */
  'aria-label'?: string;
  /** The handles overlay (or any layer drawn above the items). It gets the board context. */
  overlay?: ReactNode;
  /** Layers in screen space above the items; they can use the board hooks. */
  children?: ReactNode;
  /** Called once with the runtime after mount. */
  onReady?: (runtime: BoardRuntime) => void;
}

const isResolved = (s: BoardProps['settings']): s is InteractionSettings =>
  !!s &&
  typeof (s as InteractionSettings).look === 'object' &&
  typeof (s as InteractionSettings).enableByType === 'object';

const EMPTY_ITEMS: readonly Item[] = [];
const NO_CALLBACKS: BoardCallbacks = {};
const NO_TYPES: ToolTypes = {};

export const Board = forwardRef<BoardRuntime | null, BoardProps>(function Board(props, ref) {
  const {
    store: givenStore,
    items,
    order,
    onChange,
    widgets,
    settings: settingsIn,
    callbacks = NO_CALLBACKS,
    tool,
    onToolChange,
    defaultCamera,
    camera,
    toolTypes = NO_TYPES,
    readOnly = false,
    dragMode = 'select',
    wheelMode = 'scroll',
    keymap = DEFAULT_KEYMAP,
    labels: labelsIn,
    className,
    style,
    overlay,
    children,
    onReady,
  } = props;

  const settings = useMemo(
    () => (isResolved(settingsIn) ? settingsIn : resolveSettings(settingsIn ?? null)),
    [settingsIn],
  );
  const labels = useMemo(() => ({ ...DEFAULT_LABELS, ...labelsIn }), [labelsIn]);

  // the store: given, or a controlled store over the props (made once)
  const [controlled] = useState<ControlledStore | null>(() =>
    givenStore ? null : createControlledStore(items ?? EMPTY_ITEMS, order, onChange),
  );
  const store = givenStore ?? controlled!;

  // one controller per store
  const c = useMemo<BoardController>(
    () =>
      createBoardRuntime({
        store,
        widgets,
        settings,
        callbacks,
        toolTypes,
        readOnly,
        dragMode,
        wheelMode,
        keymap,
        labels,
        onToolChange,
        camera: camera ?? defaultCamera,
        tool,
      }),
    // the controller lives as long as the store; later prop changes go through update()
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store],
  );

  // dispose when the controller is replaced or the board unmounts (deferred, so StrictMode's re-mount keeps it)
  const disposeT = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (disposeT.current) clearTimeout(disposeT.current);
    disposeT.current = null;
    return () => {
      disposeT.current = setTimeout(() => c.dispose(), 0);
    };
  }, [c]);

  // props into the controller (no re-creation)
  c.update({ widgets, settings, callbacks, toolTypes, readOnly, dragMode, wheelMode, keymap, labels, onToolChange });

  // controlled data
  useLayoutEffect(() => {
    if (!controlled) return;
    controlled.setOnChange(onChange);
    controlled.sync(items ?? EMPTY_ITEMS, order);
  }, [controlled, items, order, onChange]);

  // controlled tool and camera
  useLayoutEffect(() => {
    if (tool && c.state().tool !== tool) c.setState({ tool });
  }, [c, tool]);
  useLayoutEffect(() => {
    if (camera) c.cam.set(camera);
  }, [c, camera]);

  useImperativeHandle(ref, () => c.rt, [c]);

  const rootRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const ready = useRef<BoardController | null>(null);

  // camera, session, keys
  useLayoutEffect(() => {
    const root = rootRef.current;
    const world = worldRef.current;
    if (!root || !world) return;
    c.cam.attach(root, world, gridRef.current);
    c.attach(root);
    let session: SessionHandle | null = attachSession(c, root, world);
    installActions(c, () => session);
    const offKeys = attachKeys(c, root, session);
    // z-order follows the store (a reorder changes no item record)
    const offZ = c.rt.store.subscribe(() => {
      for (const id of c.canvasOrder()) {
        const el = c.rt.elementFor(id);
        if (el) el.style.zIndex = String(c.zOf(id));
      }
    });
    // the viewport decides what is culled
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => c.attach(root)) : null;
    ro?.observe(root);
    return () => {
      ro?.disconnect();
      offZ();
      offKeys();
      session?.dispose();
      session = null;
      c.runAction = () => false;
      c.attach(null);
      c.cam.attach(null, null, null);
    };
  }, [c]);

  useEffect(() => {
    if (ready.current === c) return;
    ready.current = c;
    onReady?.(c.rt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c]);

  const ids = useSyncExternalStore(c.subscribeRender, c.renderIds, c.renderIds);
  const tl = useSessionSlice(c, (s) => s.tool);

  return (
    <BoardContext.Provider value={c}>
      <div
        ref={rootRef}
        data-jk="board"
        data-tool={tl}
        data-drag-mode={dragMode}
        data-view-only={readOnly ? '' : undefined}
        role="application"
        aria-label={props['aria-label'] ?? labels.board}
        aria-roledescription={labels.boardRole}
        tabIndex={0}
        className={className}
        style={{
          position: 'relative',
          overflow: 'hidden',
          touchAction: 'none',
          userSelect: 'none',
          outline: 'none',
          ...style,
        }}
      >
        <div
          ref={gridRef}
          data-jk-part="grid"
          aria-hidden
          className="jk-grid"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        />
        <div
          ref={worldRef}
          data-jk-part="world"
          role="group"
          style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transformOrigin: '0 0' }}
        >
          {ids.map((id) => (
            <BoardItem key={id} id={id} controller={c} />
          ))}
          <WorldDrafts c={c} />
        </div>
        <ScreenBand c={c} />
        {overlay}
        {children}
      </div>
    </BoardContext.Provider>
  );
});

/** Guides (no overlay), the freehand stroke and the box being drawn by a creation tool. World units. */
function WorldDrafts({ c }: { c: BoardController }) {
  const overlay = useSessionSlice(c, (s) => !!s.overlay);
  const guides = useSessionSlice(c, (s) => s.guides);
  const draft = useSessionSlice(c, (s) => s.draft ?? null);
  const creating = useSessionSlice(c, (s) => s.creating ?? null);
  return (
    <>
      {!overlay && guides.length > 0 && (
        <svg className="jk-guides" width="1" height="1" aria-hidden>
          {guides.map((g, i) => (
            <line
              key={i}
              className="jk-guide"
              data-kind={g.kind === 'center' ? 'mid' : 'edge'}
              x1={g.x1}
              y1={g.y1}
              x2={g.x2}
              y2={g.y2}
            />
          ))}
        </svg>
      )}
      {draft && draft.length > 1 && (
        <svg
          data-jk-part="draft"
          width="1"
          height="1"
          aria-hidden
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            overflow: 'visible',
            pointerEvents: 'none',
            zIndex: 'var(--z-band)' as unknown as number,
          }}
        >
          <path
            d={pathOf(draft)}
            fill="none"
            stroke="rgb(var(--ink))"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {creating && creating.w > 0 && creating.h > 0 && (
        <div
          data-jk-part="creating"
          aria-hidden
          style={{
            position: 'absolute',
            left: creating.x,
            top: creating.y,
            width: creating.w,
            height: creating.h,
            pointerEvents: 'none',
            border: 'calc(1.5px / var(--cam-z, 1)) dashed var(--acc)',
            borderRadius: 'calc(8px / var(--cam-z, 1))',
            zIndex: 'var(--z-band)' as unknown as number,
          }}
        />
      )}
    </>
  );
}

/** The marquee in screen px (the overlay draws its own when mounted). */
function ScreenBand({ c }: { c: BoardController }) {
  const overlay = useSessionSlice(c, (s) => !!s.overlay);
  const band = useSessionSlice(c, (s) => s.band);
  if (overlay || !band || band.w <= 0 || band.h <= 0) return null;
  const a = c.cam.worldToScreen({ x: band.x, y: band.y });
  const z = c.cam.get().z;
  return (
    <div
      className="jk-band"
      data-jk-part="band"
      aria-hidden
      style={{ left: a.x, top: a.y, width: band.w * z, height: band.h * z }}
    />
  );
}
