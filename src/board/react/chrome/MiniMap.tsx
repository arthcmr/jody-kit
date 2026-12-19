// The mini map (jody-app board/MiniMap.jsx, D-57): a small picture of everything on the board with an orange box for
// the part on screen. Click or drag in it to move the view there. Drawn as SVG (the app uses a 2D canvas) so it takes
// the theme's variables and is testable; positions follow drags live through the gesture stream.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Map as MapIcon, X } from 'lucide-react';
import type { Box, Item, Point } from '../../core/types';
import { stickyColor } from '../../../tokens/colors';
import { cx } from '../../../internal/cx';
import { useIsPhone } from '../../../internal/media';
import { useCamera, useController } from '../context';
import type { BoardRuntime } from '../runtime';
import { useGestureFrames, useStoreVersion } from './hooks';
import { KEYS_OFF, chromeZ } from './isolate';
import { chromeLabels, type ChromeLabels } from './labels';
import { MAP_MAX, fromMap, mapFrame, toMap, type MapFrame } from './mapGeom';

/** How a shape is drawn: `kind` picks the class (zone, media, card), `fill` overrides the colour. */
export interface MapLook {
  kind: 'zone' | 'media' | 'card' | 'note';
  fill?: string;
}

export interface MiniMapProps {
  /** Fade out 1.2 s after the view stops moving, as in jody-app (default true). Hovered or focused, it stays. */
  autoHide?: boolean;
  /** Collapse to a button: 'auto' (default) on phones only. */
  collapsible?: 'auto' | boolean;
  /** Largest map size, px (default 220 by 140). */
  max?: { w: number; h: number };
  /** Look of an item on the map, or null to leave it out. Default: zones, media, notes in their colour, cards. */
  lookOf?: (item: Item, runtime: BoardRuntime) => MapLook | null;
  /** Visible strings. */
  labels?: Partial<ChromeLabels>;
  className?: string;
}

const SKIP_KINDS = ['edge', 'ink', 'sticker'];

/** Default look: jody-app's (zones grey, media darker grey, stickies in their colour, the rest white). */
export function defaultMapLook(it: Item, rt: BoardRuntime): MapLook | null {
  const kinds = rt.kindsOf(it);
  if (SKIP_KINDS.some((k) => kinds.includes(k)) || it.type === 'edge') return null;
  if (rt.capsOf(it).zone) return { kind: 'zone' };
  if (kinds.includes('note')) {
    const d = it.data as { color?: string; colorSet?: boolean };
    return { kind: 'note', fill: stickyColor({ color: d.color, colorSet: d.colorSet, by: it.by }).bg };
  }
  if (kinds.includes('media') || kinds.includes('player')) return { kind: 'media' };
  return { kind: 'card' };
}

const KEY_STEP = 0.1;

/**
 * The mini map: mount it as a child of <Board>. Click or drag to centre the view there; arrow keys pan (Shift for
 * bigger steps). On phones it folds into a button.
 */
export function MiniMap({
  autoHide = true,
  collapsible = 'auto',
  max = MAP_MAX,
  lookOf = defaultMapLook,
  labels: labelsIn,
  className,
}: MiniMapProps) {
  const c = useController();
  const rt = c.rt;
  const L = chromeLabels(labelsIn);
  const cam = useCamera();
  useStoreVersion(rt);
  useGestureFrames(rt);
  const phone = useIsPhone();
  const canCollapse = collapsible === 'auto' ? phone : collapsible;
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(true);
  const held = useRef({ hover: false, focus: false, drag: false });
  const frameRef = useRef<MapFrame | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // shows while the view moves, fades 1.2 s after it stops (not while hovered, focused or dragged)
  const later = (ms = 1200) => {
    if (timer.current) clearTimeout(timer.current);
    if (!autoHide) return;
    timer.current = setTimeout(() => {
      const h = held.current;
      if (!h.hover && !h.focus && !h.drag) setShown(false);
    }, ms);
  };
  useEffect(() => {
    setShown(true);
    later();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cam.x, cam.y, cam.z, autoHide]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  // the root has no size on the first render, and resizes without moving the camera: follow its size
  const [, setSize] = useState('');
  useEffect(() => {
    const root = rt.root;
    if (!root || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setSize(`${root.clientWidth}x${root.clientHeight}`));
    ro.observe(root);
    return () => ro.disconnect();
  }, [rt]);

  const v = rt.camera.viewport();
  const view: Box = { x: -cam.x / cam.z, y: -cam.y / cam.z, w: (v.w || 1) / cam.z, h: (v.h || 1) / cam.z };
  const shapes: (Box & { id: string; look: MapLook })[] = [];
  for (const id of rt.canvasOrder()) {
    const it = rt.store.getItem(id);
    const b = it && rt.boxOf(id);
    if (!it || !b) continue;
    const look = lookOf(it, rt);
    if (look) shapes.push({ id, x: b.x, y: b.y, w: b.w || 160, h: b.h || 112, look });
  }
  // zones first, under the rest
  shapes.sort((a, b) => (b.look.kind === 'zone' ? 1 : 0) - (a.look.kind === 'zone' ? 1 : 0));
  const f = mapFrame(shapes, view, max);
  frameRef.current = f;
  const vr = toMap(view, f);

  const centreOn = (w: Point) => {
    const z = rt.camera.get().z;
    const vp = rt.camera.viewport();
    rt.camera.set({ x: vp.w / 2 - w.x * z, y: vp.h / 2 - w.y * z, z });
  };
  const at = (e: { clientX: number; clientY: number; currentTarget: Element }) => {
    const r = e.currentTarget.getBoundingClientRect();
    const fr = frameRef.current;
    if (!fr) return;
    centreOn(fromMap({ x: e.clientX - r.left, y: e.clientY - r.top }, fr));
  };
  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    held.current.drag = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    at(e);
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (held.current.drag) at(e);
  };
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    held.current.drag = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    later();
  };
  const onKey = (e: KeyboardEvent) => {
    const d: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const step = d[e.key];
    if (!step) return;
    e.preventDefault();
    const k = e.shiftKey ? KEY_STEP * 4 : KEY_STEP;
    centreOn({ x: view.x + view.w / 2 + step[0] * view.w * k, y: view.y + view.h / 2 + step[1] * view.h * k });
  };

  if (canCollapse && !open)
    return (
      <button
        type="button"
        {...KEYS_OFF}
        data-jk="minimap"
        data-collapsed=""
        className={cx('jk-minimap jk-panel jk-minimap-toggle absolute bottom-4 left-4 focus-ring', className)}
        style={{ zIndex: chromeZ('--z-chrome') }}
        aria-label={L.showMinimap}
        title={L.showMinimap}
        onClick={() => setOpen(true)}
      >
        <MapIcon size={18} aria-hidden />
      </button>
    );

  const visible = shown || !autoHide || open;
  return (
    <div
      {...KEYS_OFF}
      data-jk="minimap"
      data-jk-nowheel=""
      role="group"
      aria-label={L.minimap}
      title={L.minimapHint}
      className={cx(
        'jk-minimap jk-panel absolute bottom-4 left-4 rounded-[12px] p-1.5 transition-opacity duration-200',
        className,
      )}
      style={{ zIndex: chromeZ('--z-chrome'), opacity: visible ? 1 : 0, pointerEvents: visible ? 'auto' : 'none' }}
      onPointerEnter={() => {
        held.current.hover = true;
        setShown(true);
      }}
      onPointerLeave={() => {
        held.current.hover = false;
        later(900);
      }}
      onFocus={() => {
        held.current.focus = true;
        setShown(true);
      }}
      onBlur={() => {
        held.current.focus = false;
        later(900);
      }}
    >
      <svg
        data-jk-part="map"
        width={f.w}
        height={f.h}
        tabIndex={0}
        role="img"
        aria-label={L.minimapHint}
        className="jk-minimap-map block cursor-pointer rounded-[7px] focus-ring"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        {shapes.map((s) => {
          const r = toMap(s, f);
          return (
            <rect
              key={s.id}
              data-id={s.id}
              className="jk-minimap-shape"
              data-kind={s.look.kind}
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              rx={Math.min(3, r.w / 4, r.h / 4)}
              style={s.look.fill ? { fill: s.look.fill } : undefined}
            />
          );
        })}
        <rect
          data-jk-part="view"
          className="jk-minimap-view"
          x={vr.x + 0.75}
          y={vr.y + 0.75}
          width={Math.max(2, vr.w - 1.5)}
          height={Math.max(2, vr.h - 1.5)}
        />
      </svg>
      {canCollapse && (
        <button
          type="button"
          className="jk-minimap-close absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border border-line bg-paper text-ink-3 shadow-pop focus-ring"
          aria-label={L.hideMinimap}
          title={L.hideMinimap}
          onClick={() => setOpen(false)}
        >
          <X size={13} aria-hidden />
        </button>
      )}
    </div>
  );
}
