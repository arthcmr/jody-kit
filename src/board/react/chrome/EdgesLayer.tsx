// Lines and arrows between cards, in world space under the cards (jody-app media/Edges.jsx, lab/StickyPorts.jsx).
// Edges are `edge` items (data: from, to, fs, fa, ts, tx, ty); their geometry is core/edges. During a drag the board
// writes nothing to the store, so the layer reads the previewed boxes (`boxOf`) on every gesture frame and the lines
// follow live. Cards with `ports` get the blue dot on their sides: pull it to another card (or anywhere) for an arrow.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Box, Item, Op, Point, Side } from '../../core/types';
import {
  PORTS,
  arrowHead,
  cardAt,
  createEdgeOps,
  curve,
  edgeCurve,
  edgePath,
  portAt,
  portPoint,
  portsVisible,
  type Card,
  type Curve,
  type EdgeData,
  type PortSpot,
} from '../../core/edges';
import { useBoardState, useController } from '../context';
import type { BoardRuntime } from '../runtime';
import { useGestureFrames, useStoreVersion } from './hooks';
import { chromeLabels, type ChromeLabels } from './labels';

/** An edge as the media unit's EdgeLayer takes it. */
export type EdgeView = EdgeData & { id: string };

/** What a custom edge renderer gets. Shaped like the media unit's `EdgeLayerProps`, so `render={(p) => <EdgeLayer {...p} />}` works. */
export interface EdgesRenderProps {
  edges: EdgeView[];
  /** Card boxes by id, world units, as previewed right now. */
  boxes: Record<string, Card>;
  selected: string[];
  onSelect(id: string, additive: boolean): void;
  onRemove(id: string): void;
}

export interface EdgesLayerProps {
  /** Draw the edges yourself (for example with the media unit's EdgeLayer). Default: plain lines and arrows. */
  render?: (props: EdgesRenderProps) => ReactNode;
  /** Which items are edges (default: type 'edge'). */
  isEdge?: (item: Item) => boolean;
  /** Show port dots on cards with the `ports` capability and pull arrows from them (default true; off when read-only). */
  ports?: boolean;
  /** Type of the item an arrow is saved as (default 'edge'). */
  edgeType?: string;
  /** Arrow stroke width, world units (default 2.5). */
  arrowWidth?: number;
  /** Draw edges whose end is docked to a sidebar up to the docked window (default true). */
  dockedEnds?: boolean;
  /** Visible strings. */
  labels?: Partial<ChromeLabels>;
}

const isEdgeDefault = (it: Item) => it.type === 'edge';

interface Pull {
  from: string;
  side: Side;
  along: number;
  /** Pointer, world units. */
  to: Point;
  /** Card under the pointer. */
  target: string | null;
}

/** The board layer that draws edges and pulls new arrows. Mount it as a child of <Board>. */
export function EdgesLayer({
  render,
  isEdge = isEdgeDefault,
  ports = true,
  edgeType = 'edge',
  arrowWidth = 2.5,
  dockedEnds = true,
  labels: labelsIn,
}: EdgesLayerProps) {
  const c = useController();
  const rt = c.rt;
  const L = chromeLabels(labelsIn);
  useStoreVersion(rt);
  useGestureFrames(rt);
  const selection = useBoardState((s) => s.selection);
  const [under, setUnder] = useState<HTMLElement | null>(null);
  // re-draw on camera moves only while an edge ends at a docked window (its world box moves with the camera)
  const followCamera = useRef(false);
  const [, redraw] = useState(0);
  useEffect(() => rt.camera.subscribe(() => followCamera.current && redraw((n) => n + 1)), [rt]);
  const [over, setOver] = useState<HTMLElement | null>(null);

  // two hosts in the world element: one before the cards (edges), one above them (port dots)
  useEffect(() => {
    const world = rt.root?.querySelector<HTMLElement>('[data-jk-part="world"]');
    if (!world) return;
    const a = document.createElement('div');
    a.setAttribute('data-jk', 'edges-host');
    // presses on edges and ports are theirs: the board's session skips [data-jk-interactive]
    a.setAttribute('data-jk-interactive', '');
    a.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none';
    const b = document.createElement('div');
    b.setAttribute('data-jk', 'ports-host');
    b.setAttribute('data-jk-interactive', '');
    b.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:99999';
    world.prepend(a);
    world.append(b);
    setUnder(a);
    setOver(b);
    return () => {
      a.remove();
      b.remove();
    };
  }, [rt]);

  // ---------------------------------------------------------------- edges and the boxes of their ends
  const edges: EdgeView[] = [];
  const boxes: Record<string, Card> = {};
  const need = new Set<string>();
  let zones = 0;
  for (const id of rt.store.getOrder()) {
    const it = rt.store.getItem(id);
    if (!it) continue;
    if (isEdge(it)) {
      const d = it.data as unknown as EdgeData;
      if (typeof d.from !== 'string') continue;
      edges.push({ ...d, id });
      need.add(d.from);
      if (d.to) need.add(d.to);
    }
  }
  const canvas = new Set(rt.canvasOrder());
  for (const id of canvas) {
    const it = rt.store.getItem(id);
    if (it && rt.capsOf(it).zone) zones++;
  }
  // an end docked to a sidebar: its window's screen rect, in world units at the current camera (the line runs under it)
  let docks: Readonly<Record<string, Box>> | null = null;
  let toDock = false;
  for (const id of need) {
    const it = rt.store.getItem(id);
    const b = it && canvas.has(id) ? rt.boxOf(id) : null;
    if (it && b) boxes[id] = { x: b.x, y: b.y, w: b.w, h: b.h, type: it.type };
    else if (it?.dock && dockedEnds) {
      docks ??= rt.dockRects?.() ?? {};
      const r = docks[id];
      if (!r) continue;
      const tl = rt.camera.screenToWorld({ x: r.x, y: r.y });
      const z = rt.camera.get().z;
      boxes[id] = { x: tl.x, y: tl.y, w: r.w / z, h: r.h / z, type: it.type };
      toDock = true;
    }
  }
  followCamera.current = toDock;
  if (under) under.style.zIndex = String(zones);
  const selected = selection.filter((id) => edges.some((e) => e.id === id));
  const onSelect = (id: string, additive: boolean) => rt.select([id], additive ? { toggle: true } : undefined);
  const onRemove = (id: string) => rt.remove([id]);

  const o = c.opts();
  const drawn = render ? (
    render({ edges, boxes, selected, onSelect, onRemove })
  ) : (
    <DefaultEdges edges={edges} boxes={boxes} selected={selected} width={arrowWidth} labels={L} onSelect={onSelect} />
  );
  return (
    <>
      {under && createPortal(drawn, under)}
      {under && over && ports && !o.readOnly && (
        <Ports
          under={under}
          over={over}
          edgeType={edgeType}
          width={arrowWidth}
          commit={(ops, label) => c.commit(ops, label)}
          newId={() => c.newId(edgeType)}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------- default drawing

function DefaultEdges({
  edges,
  boxes,
  selected,
  width,
  labels: L,
  onSelect,
}: {
  edges: EdgeView[];
  boxes: Record<string, Card>;
  selected: string[];
  width: number;
  labels: ChromeLabels;
  onSelect(id: string, additive: boolean): void;
}) {
  const get = (id: string) => boxes[id];
  const rows = edges.flatMap((e) => {
    const a = get(e.from);
    const b = e.to ? get(e.to) : undefined;
    if (!a || (!e.fs && !b)) return [];
    const cv = (e.fs ? edgeCurve(e, get) : curve(a, b as Card)) as (Curve & { ang?: number }) | null;
    return cv ? [{ e, c: cv }] : [];
  });
  if (!rows.length) return null;
  return (
    <svg data-jk="edges" className="jk-edges" width="1" height="1" aria-hidden>
      {rows.map(({ e, c }) => {
        const on = selected.includes(e.id);
        const arrow = !!e.fs;
        return (
          <g
            key={e.id}
            className="jk-edge"
            data-id={e.id}
            data-kind={arrow ? 'arrow' : 'line'}
            data-selected={on ? '' : undefined}
          >
            <path
              className="jk-edge-hit"
              d={c.d}
              fill="none"
              stroke="transparent"
              strokeWidth="18"
              onPointerDown={(ev) => onSelect(e.id, ev.shiftKey)}
            >
              <title>{arrow ? L.arrow : L.line}</title>
            </path>
            <path
              className="jk-edge-line"
              d={c.d}
              fill="none"
              stroke={arrow ? 'var(--jk-edge-arrow)' : 'var(--acc)'}
              strokeWidth={on ? width + 1 : width}
              strokeLinecap="round"
            />
            {arrow ? (
              <path
                d={arrowHead(c.q, c.ang ?? 0, PORTS.arrowHead)}
                fill="none"
                stroke="var(--jk-edge-arrow)"
                strokeWidth={on ? width + 1 : width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <>
                <circle cx={c.p.x} cy={c.p.y} r="5" fill="var(--panel)" stroke="var(--acc)" strokeWidth="2.5" />
                <circle cx={c.q.x} cy={c.q.y} r="5" fill="var(--acc)" />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function PullPreview({ pull, rt, width }: { pull: Pull; rt: BoardRuntime; width: number }) {
  const from = rt.boxOf(pull.from);
  if (!from) return null;
  const tb = pull.target ? rt.boxOf(pull.target) : null;
  const p = edgePath({ box: from, side: pull.side, along: pull.along }, tb ? { box: tb } : pull.to);
  return (
    <svg data-jk-part="pull" className="jk-edges" width="1" height="1" aria-hidden>
      <path d={p.d} fill="none" stroke="var(--jd-blue)" strokeWidth={width} strokeLinecap="round" />
      <path
        d={p.head}
        fill="none"
        stroke="var(--jd-blue)"
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {tb && (
        <rect
          className="jk-edge-target"
          x={tb.x}
          y={tb.y}
          width={tb.w}
          height={tb.h}
          rx={rt.radiusOf(pull.target!)}
          fill="none"
          stroke="var(--jd-blue)"
          strokeWidth={2}
        />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------------- ports

/**
 * The port dot under the pointer and the pull gesture (lab/StickyPorts.jsx). Its own component, so pointer moves
 * re-render the dot only. The dot lives in the host above the cards and the preview in the one under them.
 */
function Ports({
  under,
  over,
  edgeType,
  width,
  commit,
  newId,
}: {
  under: HTMLElement;
  over: HTMLElement;
  edgeType: string;
  width: number;
  commit(ops: Op[], label: string): void;
  newId(): string;
}) {
  const c = useController();
  const rt = c.rt;
  const st = useBoardState((s) => s);
  const [pull, setPull] = useState<Pull | null>(null);
  const last = useRef<PortSpot | null>(null);
  const spotRef = useRef<PortSpot | null>(null);
  const fns = useRef({ commit, newId, edgeType });
  fns.current = { commit, newId, edgeType };
  const z = rt.camera.get().z || 1;

  let spot: PortSpot | null = null;
  const idle = st.phase === 'idle' || st.phase === 'hover';
  if (!pull && idle && st.tool === 'select' && portsVisible(rt.camera.label())) {
    const w = rt.camera.screenToWorld(st.pointer);
    // the runtime's own lookup: the same spot its hit test gives the side to (so cursor and press agree)
    const found = c.portSpotAt(w);
    const h = st.hover;
    const id = found?.id ?? (h && h.kind === 'item' ? h.id : (last.current?.id ?? null));
    const it = id ? rt.store.getItem(id) : undefined;
    const caps = it ? rt.capsOf(it) : null;
    if (it && caps?.ports && st.editing !== it.id && !it.dock) {
      const b = rt.boxOf(it.id) ?? it;
      spot = found ?? portAt({ ...it, ...b }, w, z, caps.ports.sides);
      // keep the dot while the pointer is on it (it sits just outside the card, past the hover band)
      if (!spot && last.current && last.current.id === it.id) {
        const p = portPoint(b, last.current.side, last.current.along, z);
        if (Math.hypot(p.x - w.x, p.y - w.y) <= PORTS.hit / 2 / z) spot = last.current;
      }
    }
  }
  last.current = spot;
  spotRef.current = spot;
  const box = spot ? rt.boxOf(spot.id) : null;
  const at = spot && box ? portPoint(box, spot.side, spot.along, z) : null;

  // while mounted, a port spot takes its side from the resize edge in the board's hit test
  useEffect(() => {
    c.portsOn++;
    return () => {
      c.portsOn--;
    };
  }, [c]);

  useEffect(() => {
    const toWorld = (e: PointerEvent) => {
      const r = rt.root!.getBoundingClientRect();
      return rt.camera.screenToWorld({ x: e.clientX - r.left, y: e.clientY - r.top });
    };
    const withBox = (x: Item): Item => ({ ...x, ...(rt.boxOf(x.id) ?? {}) });
    const down = (e: PointerEvent) => {
      const s0 = spotRef.current;
      if (!s0 || e.button !== 0 || !(e.target as Element).closest?.('[data-port]')) return;
      e.stopPropagation();
      e.preventDefault();
      const sx = e.clientX;
      const sy = e.clientY;
      let moved = false;
      let live: Pull | null = null;
      const cards = () =>
        rt
          .canvasOrder()
          .map((id) => rt.store.getItem(id))
          .filter((x): x is Item => !!x && !rt.capsOf(x).zone)
          .map(withBox);
      const stop = () => {
        window.removeEventListener('pointermove', mv, true);
        window.removeEventListener('pointerup', up, true);
        window.removeEventListener('pointercancel', stop, true);
        setPull(null);
      };
      const mv = (ev: PointerEvent) => {
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        moved = true;
        const t = toWorld(ev);
        const to = cardAt(t, cards(), s0.id);
        live = { from: s0.id, side: s0.side, along: s0.along, to: t, target: to?.id ?? null };
        setPull(live);
      };
      const up = (ev: PointerEvent) => {
        stop();
        const from = rt.store.getItem(s0.id);
        if (!moved || !live || !from) return;
        const target = live.target ? rt.store.getItem(live.target) : null;
        const f = fns.current;
        const ops = createEdgeOps(
          withBox(from),
          s0.side,
          s0.along,
          target ? withBox(target) : toWorld(ev),
          (type, data) => ({
            id: f.newId(),
            type: f.edgeType || type,
            x: 0,
            y: 0,
            w: 0,
            h: 0,
            by: 'you',
            born: Date.now(),
            data,
          }),
        );
        if (ops.length) f.commit(ops, 'Add arrow');
      };
      window.addEventListener('pointermove', mv, true);
      window.addEventListener('pointerup', up, true);
      window.addEventListener('pointercancel', stop, true);
    };
    over.addEventListener('pointerdown', down);
    return () => over.removeEventListener('pointerdown', down);
  }, [over, rt]);

  const dot = Math.max(4, PORTS.dot) / z;
  const hit = Math.max(dot, PORTS.hit / z);
  return (
    <>
      {pull && createPortal(<PullPreview pull={pull} rt={rt} width={width} />, under)}
      {!pull &&
        spot &&
        at &&
        createPortal(
          <div
            data-port={spot.side}
            data-id={spot.id}
            aria-hidden
            className="jk-port flex items-center justify-center"
            style={{
              position: 'absolute',
              left: at.x - hit / 2,
              top: at.y - hit / 2,
              width: hit,
              height: hit,
              cursor: 'crosshair',
            }}
          >
            <div className="jk-port-dot" style={{ width: dot, height: dot, ['--jk-z' as string]: z }} />
          </div>,
          over,
        )}
    </>
  );
}
