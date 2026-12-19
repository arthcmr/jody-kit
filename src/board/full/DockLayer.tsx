// Docked items in left and right dock sidebars (jody-app focus/DockedPanels.jsx). The board lays docked windows out in
// screen space (`rt.dockRects()`, the dock layout) but does not draw them; this layer does, inside the board root:
// a navigation Sidebar per side, each window the card itself at the window's size (D-97, the app's CardPanel), or a
// navigation DockPanel when the `chrome` prop asks for one. Drag a window out (by its header; a card with no header of
// its own from anywhere on it) to float it at the nearest free spot (D-97), or to the other edge to dock it there. The
// side handle and the line between stacked windows are the board's (session: `dockHitTest`). On narrow boards the
// sidebars become bottom sheets.
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import type { Box, Item } from '../core/types';
import { useBoardRuntime, useBoardState, useItem } from '../react/context';
import type { AnyWidgetDef } from '../react/defs';
import { ItemErrorBoundary } from '../react/ItemErrorBoundary';
import { DEFAULT_LABELS } from '../react/labels';
import type { BoardRuntime } from '../react/runtime';
import { useStoreVersion } from '../react/chrome/hooks';
import { DockPanel, type DockPanelSize } from '../../navigation/DockPanel';
import { Sidebar } from '../../navigation/Sidebar';
import { BottomSheet } from '../../overlays/BottomSheet';
import type { MenuEntry as OverlayMenuEntry } from '../../overlays/MenuParts';
import { cx } from '../../internal/cx';

type Side = 'left' | 'right';

/** Visible strings of the dock layer. */
export interface DockLayerLabels {
  /** Region name of a dock sidebar. */
  sidebar: (side: Side) => string;
  /** The button that opens a side's sheet on narrow boards. */
  open: (side: Side, count: number) => string;
  /** Sheet title. */
  sheet: (side: Side) => string;
  float: string;
  dockOther: (side: Side) => string;
  remove: string;
  /** Accessible name of a docked window. */
  window: (title: string) => string;
}

export const DOCK_LAYER_LABELS: DockLayerLabels = {
  sidebar: (s) => (s === 'left' ? 'Left dock' : 'Right dock'),
  open: (s, n) => `${s === 'left' ? 'Left' : 'Right'} dock, ${n} docked`,
  sheet: (s) => (s === 'left' ? 'Left dock' : 'Right dock'),
  float: 'Float on the board',
  dockOther: (s) => (s === 'left' ? 'Dock right' : 'Dock left'),
  remove: 'Remove',
  window: (t) => `${t}, docked`,
};

/** How a docked item is framed: 'own' draws the card itself at the window's size, 'panel' puts it in a DockPanel. */
export type DockChrome = 'own' | 'panel';

export interface DockLayerProps {
  /**
   * 'sidebars' draws windows at the dock layout's rects; 'sheets' shows a button per side that opens a bottom sheet;
   * 'auto' (default) uses sheets when the board is narrower than `sheetBelow`.
   */
  mode?: 'auto' | 'sidebars' | 'sheets';
  /** Board width in px below which 'auto' uses sheets (default 900: tablets and phones). */
  sheetBelow?: number;
  /** Frame for an item. Default 'own' for every card (D-97: a docked card is the card itself, at the window's size). */
  chrome?: (item: Item, def: AnyWidgetDef | undefined, runtime: BoardRuntime) => DockChrome;
  /** Pixels a header must be dragged before it lifts out of the dock (default 8). */
  dragStart?: number;
  /** Visible strings. */
  labels?: Partial<DockLayerLabels>;
  className?: string;
}

/** D-97: every docked card is drawn as itself; which cards dock comes only from `caps(item).dock`. */
const defaultChrome = (): DockChrome => 'own';

/**
 * Parts of a docked card that keep the pointer: a press there never lifts the window (typing, media, frames, its own
 * controls). Elsewhere a card with no header of its own lifts from anywhere (DockedPanels.jsx `startPanelDrag`).
 */
const KEEPS =
  'button,a,input,textarea,select,video,audio,iframe,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"],[data-nodrag],[data-tab]';

/** The board's viewport size, re-read when the board root resizes. */
function useViewport(rt: BoardRuntime): { w: number; h: number } {
  const [vp, setVp] = useState(() => rt.camera.viewport());
  useEffect(() => {
    const root = rt.root;
    if (!root || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setVp(rt.camera.viewport()));
    ro.observe(root);
    return () => ro.disconnect();
  }, [rt]);
  return vp;
}

/** Draws docked items. Mount it as a child of <Board> (FullBoard does). */
export function DockLayer({
  mode = 'auto',
  sheetBelow = 900,
  chrome = defaultChrome,
  dragStart = 8,
  labels: lp,
  className,
}: DockLayerProps) {
  const rt = useBoardRuntime();
  const L = { ...DOCK_LAYER_LABELS, ...lp };
  const version = useStoreVersion(rt);
  const vp = useViewport(rt);
  // while a card is dragged to an edge, the other windows part to their previewed rects
  const parted = useBoardState((s) => s.dockLayout ?? null);
  // a width or height being set from the board's dock handles follows the pointer at once (no easing)
  const sizing = useBoardState((s) => !!s.dockLayout && (s.phase === 'resize' || s.phase === 'split'));
  // the first layout with a measured viewport places the windows at once: easing them in from a layout made before
  // the board had a size swept the right side's windows across the whole board
  const [settled, setSettled] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  // Until then every render places the windows with no easing, and the browser must see that place before the easing
  // goes on: React can commit the measured layout and `settled` in one frame, and then the windows ease from the
  // unmeasured place anyway (the right side's swept across the board on load, and took presses meant for the cards
  // under them). Reading the layout here makes the browser take the place now.
  useLayoutEffect(() => {
    if (!settled) void layer.current?.getBoundingClientRect();
  });
  useEffect(() => {
    if (vp.w > 0 && !settled) setSettled(true);
  }, [vp.w, settled]);
  const rects = useMemo(
    () => (rt.dockRects ? rt.dockRects() : {}),
    // the layout depends on the docked items (store) and the viewport
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rt, version, vp.w, vp.h],
  );
  const ids = Object.keys(rects);
  const sheets = mode === 'sheets' || (mode === 'auto' && vp.w < sheetBelow);
  const [openSide, setOpenSide] = useState<Side | null>(null);
  if (!ids.length) return null;
  const bySide = (side: Side) => ids.filter((id) => rects[id]!.side === side).sort((a, b) => rects[a]!.y - rects[b]!.y);

  if (sheets) {
    return (
      <div data-jk="dock-layer" data-mode="sheets" className={className}>
        {(['left', 'right'] as const).map((side) => {
          const list = bySide(side);
          if (!list.length) return null;
          return (
            <button
              key={side}
              type="button"
              data-jk-interactive=""
              data-jk-part={`open-${side}`}
              aria-label={L.open(side, list.length)}
              aria-expanded={openSide === side}
              onClick={() => setOpenSide(side)}
              className={cx(
                'jk-dock-open focus-ring absolute top-16 flex h-10 items-center gap-1.5 rounded-full border border-pline bg-panel px-3 text-[13px] font-semibold text-ink shadow-sh',
                side === 'left' ? 'left-3' : 'right-3',
              )}
              style={{ zIndex: 'var(--jk-layer-dock)' as unknown as number }}
            >
              <DockGlyph side={side} />
              <span>{list.length}</span>
            </button>
          );
        })}
        {openSide && (
          <BottomSheet open onClose={() => setOpenSide(null)} title={L.sheet(openSide)} maxHeight="85dvh">
            <Sidebar data-jk-part="sheet" data-side={openSide} className="pb-4">
              {bySide(openSide).map((id) => (
                <DockedWindow key={id} id={id} side={openSide} chrome={chrome} labels={L} sheet dragStart={dragStart} />
              ))}
            </Sidebar>
          </BottomSheet>
        )}
      </div>
    );
  }

  return (
    <div
      ref={layer}
      data-jk="dock-layer"
      data-mode="sidebars"
      className={cx('pointer-events-none absolute inset-0', className)}
      style={{ zIndex: 'var(--jk-layer-dock)' as unknown as number }}
    >
      {(['left', 'right'] as const).map((side) => {
        const list = bySide(side);
        if (!list.length) return null;
        return (
          <Sidebar
            key={side}
            role="region"
            aria-label={L.sidebar(side)}
            data-side={side}
            data-jk-nowheel=""
            className="!absolute inset-0 !gap-0 !px-0"
          >
            {list.map((id) => (
              <DockedWindow
                key={id}
                id={id}
                side={side}
                rect={parted?.[id] ?? rects[id]!}
                sizing={sizing || !settled}
                chrome={chrome}
                labels={L}
                dragStart={dragStart}
              />
            ))}
          </Sidebar>
        );
      })}
    </div>
  );
}

function DockGlyph({ side }: { side: Side }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d={side === 'left' ? 'M9 4v16' : 'M15 4v16'} />
    </svg>
  );
}

interface WindowProps {
  id: string;
  side: Side;
  /** Screen rect relative to the board root (sidebars); none in a sheet. */
  rect?: Box;
  chrome: NonNullable<DockLayerProps['chrome']>;
  labels: DockLayerLabels;
  sheet?: boolean;
  /** The board is sizing the dock: no easing on the rect. */
  sizing?: boolean;
  dragStart: number;
}

/** Tallest a docked window grows in a bottom sheet, in px. */
const SHEET_MAX_H = 420;

/** Resize bursts fold into one undo step. */
function useResizer(rt: BoardRuntime, id: string) {
  const last = useRef(0);
  return (size: DockPanelSize) => {
    const it = rt.store.getItem(id);
    if (!it?.dock) return;
    const dock = { ...it.dock };
    if (size.width !== undefined) dock.w = size.width;
    if (size.height === null) delete dock.h;
    else if (size.height !== undefined) dock.h = size.height;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    const merge = now - last.current < 600;
    last.current = now;
    rt.apply({
      ops: [{ op: 'patch', id, set: { dock } }],
      label: 'Resize',
      undo: merge ? 'merge' : 'step',
      source: 'user',
    });
  };
}

const DockedWindow = memo(function DockedWindow({
  id,
  side,
  rect,
  chrome,
  labels: L,
  sheet,
  sizing,
  dragStart,
}: WindowProps) {
  const rt = useBoardRuntime();
  const item = useItem(id);
  const selected = useBoardState((s) => s.selection.includes(id));
  const resize = useResizer(rt, id);
  const [lift, setLift] = useState<{ dx: number; dy: number } | null>(null);
  const drag = useRef<{ x: number; y: number; id: number; moved: boolean; el: HTMLElement } | null>(null);
  if (!item) return null;
  const def = rt.defOf(item.type);
  const Render = def?.render as ((p: { item: Item; api: unknown }) => ReactNode) | undefined;
  const api = rt.apiFor(item);
  const title = String((item.data as { title?: unknown }).title || def?.title || item.type);
  const frame = chrome(item, def, rt);
  const readOnly = !api.caps.dock;

  // ---- drag the header out: float where it is dropped, or dock to the other edge
  const onHeaderDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (sheet || e.button !== 0 || readOnly) return;
    const el = e.currentTarget;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, el };
    el.setPointerCapture?.(e.pointerId);
    const move = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d || ev.pointerId !== d.id) return;
      const dx = ev.clientX - d.x;
      const dy = ev.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < dragStart) return;
      d.moved = true;
      setLift({ dx, dy });
    };
    const up = (ev: PointerEvent) => {
      const d = drag.current;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      drag.current = null;
      setLift(null);
      if (!d || !d.moved || ev.type === 'pointercancel') return;
      // a drag is not a click on what it started on (the title would start renaming)
      const swallow = (c: Event) => {
        c.stopPropagation();
        c.preventDefault();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
      const r = rt.root?.getBoundingClientRect();
      if (!r) return;
      const p = { x: ev.clientX - r.left, y: ev.clientY - r.top };
      const edge = rt.settings.dockEdge;
      const other: Side = side === 'left' ? 'right' : 'left';
      if ((other === 'right' && p.x > r.width - edge) || (other === 'left' && p.x < edge)) return rt.dock(id, other);
      // still over its own column: stay docked
      const own = rect && p.x >= rect.x && p.x <= rect.x + rect.w;
      if (own) return;
      // D-97: back on the board at its own size, its top a little above the pointer, at the nearest free spot
      const at = rt.camera.screenToWorld(p);
      rt.undock(id, { x: at.x, y: at.y - 24 + (item.h || 240) / 2 });
      rt.select([id]);
      // the docked window ate the press, so the board never took focus: give it back for keyboard undo
      rt.root?.focus({ preventScroll: true });
    };
    // on the window: the pointer leaves the window element as soon as it lifts out
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const menu: OverlayMenuEntry[] = [
    { id: 'float', label: L.float, onSelect: () => floatToCenter(rt, id) },
    { id: 'dock-other', label: L.dockOther(side), onSelect: () => rt.dock(id, side === 'left' ? 'right' : 'left') },
    { id: 'remove', label: L.remove, danger: true, onSelect: () => rt.remove([id]) },
  ].filter((e) => !readOnly || e.id === 'remove') as OverlayMenuEntry[];

  const body = (
    <ItemErrorBoundary labels={DEFAULT_LABELS}>{Render ? <Render item={item} api={api} /> : null}</ItemErrorBoundary>
  );
  const style: CSSProperties | undefined = rect
    ? {
        position: 'absolute',
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: item.fold ? undefined : rect.h,
        transform: lift ? `translate(${lift.dx}px, ${lift.dy}px) rotate(${side === 'left' ? 1 : -1}deg)` : undefined,
        transition: lift || sizing ? 'none' : 'left 220ms ease, top 220ms ease, width 220ms ease, height 220ms ease',
        zIndex: lift ? 2 : undefined,
      }
    : undefined;
  const common = {
    'data-jk': 'docked',
    'data-id': id,
    'data-type': item.type,
    'data-side': side,
    'data-selected': selected ? '' : undefined,
    'data-lifted': lift ? '' : undefined,
    'data-jk-interactive': '',
    // keys typed in a docked widget stay there (the board's keymap skips [data-typing])
    'data-typing': '',
  } as const;

  if (frame === 'own') {
    return (
      <section
        {...common}
        aria-label={L.window(title)}
        style={sheet ? undefined : style}
        // in a sheet a window is as tall as its content, up to a cap (a fixed height left a gap under short ones)
        className={cx(
          'jk-docked pointer-events-auto relative',
          sheet && 'flex w-full flex-col [&>*]:max-h-[420px] [&>*]:min-h-0',
          selected && 'jk-docked-selected',
        )}
        onPointerDown={(e) => {
          rt.select([id]);
          // the card's own header lifts the window; a card with no header of its own lifts from anywhere on it except
          // its controls, editable text, video, audio and frames (the title is a rename button: it lifts too, and only a
          // press without a drag renames)
          const t = e.target as HTMLElement;
          const keep = t.closest(KEEPS);
          const header = '[data-jk-part="header"],header';
          const onHandle = t.closest(header) || !e.currentTarget.querySelector(header);
          if (onHandle && (!keep || keep.closest('[data-jk-part="title"]'))) onHeaderDown(e);
        }}
      >
        {sheet ? (
          body
        ) : (
          <div className="jk-dock-card relative h-full w-full overflow-hidden rounded-[24px]">{body}</div>
        )}
      </section>
    );
  }
  return (
    <div
      {...common}
      style={style}
      className={cx('jk-docked pointer-events-auto', sheet && 'w-full', selected && 'jk-docked-selected')}
      onPointerDown={() => rt.select([id])}
    >
      <DockPanel
        title={title}
        side={side}
        menu={menu}
        collapsed={!!item.fold}
        onCollapsedChange={() => rt.toggleFold(id)}
        style={sheet ? { maxHeight: SHEET_MAX_H } : undefined}
        onResize={sheet || readOnly ? undefined : resize}
        onHeaderPointerDown={onHeaderDown}
        aria-label={L.window(title)}
      >
        <div className="relative h-full min-h-[120px]">{body}</div>
      </DockPanel>
    </div>
  );
});

/** Float a docked item to the middle of the board's view. */
export function floatToCenter(rt: BoardRuntime, id: string): void {
  const v = rt.camera.viewport();
  rt.undock(id, rt.camera.screenToWorld({ x: v.w / 2, y: v.h / 2 }));
  rt.select([id]);
}
