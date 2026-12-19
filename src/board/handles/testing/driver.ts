// A tiny pointer session for the fake runtime: enough of the board's gesture handling to drive the handles overlay from
// real pointer and key events in stories and tests (hover, select, press and hold, move, resize from a side or corner,
// Cmd / Option / Shift modifiers, touch). Not the board's session: no snapping, linking, docking or undo. Moves and
// resizes are previewed in `state.boxes` and written to the fake's own items on release.

import type { Box, Corner, Item, Side } from '../../core/types';
import type { Hit, Modifiers } from '../../react/runtime';
import type { FakeRuntime } from './fakeRuntime';

export interface FakeDriverOptions {
  /** Called with the release of every move or resize (after the fake's items are updated). */
  onCommit?(kind: 'move' | 'resize', boxes: Record<string, Box>): void;
}

const isSideOrCorner = (z: string): z is Side | Corner => z !== 'body' && z !== 'rotate';

/** Resizes `b` by a world delta from `zone`, keeping `min`. */
export function resizeBox(b: Box, zone: Side | Corner, dx: number, dy: number, min = { w: 40, h: 40 }): Box {
  let { x, y, w, h } = b;
  if (zone.includes('e')) w = Math.max(min.w, w + dx);
  if (zone.includes('s')) h = Math.max(min.h, h + dy);
  if (zone.includes('w')) {
    const nw = Math.max(min.w, w - dx);
    x += w - nw;
    w = nw;
  }
  if (zone.includes('n')) {
    const nh = Math.max(min.h, h - dy);
    y += h - nh;
    h = nh;
  }
  return { x, y, w, h };
}

/** Wires pointer and key events on `root` (and its window) to the fake runtime's session state. Returns the cleanup. */
export function driveFakeRuntime(rt: FakeRuntime, root: HTMLElement, opts: FakeDriverOptions = {}): () => void {
  const win = root.ownerDocument.defaultView ?? window;
  let start: { x: number; y: number } | null = null;
  let carried: string[] = [];

  const local = (e: { clientX: number; clientY: number }) => {
    const r = root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const mods = (e: { shiftKey: boolean; altKey: boolean; metaKey: boolean; ctrlKey: boolean }): Modifiers => ({
    shift: e.shiftKey,
    alt: e.altKey,
    meta: e.metaKey || e.ctrlKey,
    space: rt.getState().modifiers.space,
  });
  const itemOf = (h: Hit | null): Item | undefined =>
    h && (h.kind === 'item' || h.kind === 'dock') ? rt.store.getItem(h.id) : undefined;
  const groupIds = (id: string): string[] => {
    const g = rt.store.getItem(id)?.glue?.g;
    return g ? rt.canvasOrder().filter((o) => rt.store.getItem(o)?.glue?.g === g) : [id];
  };

  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    const p = local(e);
    const hit = rt.hitTest(p);
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    start = p;
    try {
      root.setPointerCapture?.(e.pointerId);
    } catch {
      // synthetic events in tests have no active pointer
    }
    const it = itemOf(hit);
    if (!hit || (!it && hit.kind !== 'seam')) {
      rt.setState({ selection: [], pressed: null, phase: 'idle', pointer: p, touch, modifiers: mods(e) });
      start = null;
      return;
    }
    const st = rt.getState();
    let selection = st.selection;
    if (it) {
      const ids = groupIds(it.id);
      if (e.shiftKey)
        selection = selection.includes(it.id) ? selection.filter((x) => !ids.includes(x)) : [...selection, ...ids];
      else if (!selection.includes(it.id)) selection = ids;
    }
    const zone = hit.kind === 'item' || hit.kind === 'dock' ? hit.zone : null;
    const phase = hit.kind === 'seam' ? 'split' : zone === 'body' ? 'press' : zone === 'rotate' ? 'rotate' : 'resize';
    carried = it && zone === 'body' && !(e.metaKey || e.ctrlKey) ? groupIds(it.id) : it ? [it.id] : [];
    rt.setState({ selection, pressed: hit, hover: hit, phase, pointer: p, touch, modifiers: mods(e), held: 0 });
  }

  function move(e: PointerEvent) {
    const p = local(e);
    const st = rt.getState();
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (start && st.pressed) {
      const z = rt.camera.get().z || 1;
      const dx = (p.x - start.x) / z;
      const dy = (p.y - start.y) / z;
      const pr = st.pressed;
      if (
        (st.phase === 'press' || st.phase === 'drag') &&
        Math.hypot(p.x - start.x, p.y - start.y) >= rt.settings.dragStart
      ) {
        const boxes: Record<string, Box> = {};
        for (const id of carried) {
          const it = rt.store.getItem(id);
          if (it && !it.dock) boxes[id] = { x: it.x + dx, y: it.y + dy, w: it.w, h: it.h };
        }
        rt.setState({ phase: 'drag', boxes, active: carried, pointer: p, modifiers: mods(e) });
        return;
      }
      if (st.phase === 'resize' && (pr.kind === 'item' || pr.kind === 'dock') && isSideOrCorner(pr.zone)) {
        const it = rt.store.getItem(pr.id);
        if (it) {
          const c = rt.capsOf(it);
          const min = c.resize ? c.resize.min : undefined;
          // docked windows live in screen px, canvas items in world units
          const k = it.dock ? z : 1;
          const b = resizeBox(it, pr.zone, dx * k, dy * k, min);
          rt.setState({ boxes: { [it.id]: b }, active: [it.id], pointer: p, modifiers: mods(e) });
        }
        return;
      }
      rt.setState({ pointer: p, modifiers: mods(e) });
      return;
    }
    const hover = rt.hitTest(p);
    rt.setState({ hover, phase: hover ? 'hover' : 'idle', pointer: p, touch, modifiers: mods(e) });
  }

  function up(e: PointerEvent) {
    const st = rt.getState();
    const p = local(e);
    const boxes = { ...st.boxes } as Record<string, Box>;
    const kind = st.phase === 'drag' ? 'move' : st.phase === 'resize' ? 'resize' : null;
    start = null;
    carried = [];
    if (kind && Object.keys(boxes).length) {
      const all: Item[] = rt.store
        .getOrder()
        .map((id) => rt.store.getItem(id)!)
        .filter(Boolean);
      rt.setItems(all.map((it) => (boxes[it.id] ? { ...it, ...pick(boxes[it.id]!) } : it)));
    }
    rt.setState({ phase: 'hover', pressed: null, boxes: {}, active: [], held: 0, hover: rt.hitTest(p), pointer: p });
    if (kind && Object.keys(boxes).length) opts.onCommit?.(kind, boxes);
  }

  function leave() {
    if (start) return;
    rt.setState({ hover: null, phase: 'idle', pointer: { x: -999, y: -999 } });
  }

  function key(e: KeyboardEvent) {
    const st = rt.getState();
    const space = e.code === 'Space' ? e.type === 'keydown' : st.modifiers.space;
    if (e.key === 'Escape' && e.type === 'keydown') {
      start = null;
      carried = [];
      rt.setState({
        phase: 'idle',
        pressed: null,
        boxes: {},
        active: [],
        held: 0,
        selection: st.pressed ? st.selection : [],
      });
      return;
    }
    const next = { ...mods(e), space };
    // the released modifier key itself is up, whatever the event's flags say
    if (e.type === 'keyup') {
      if (e.key === 'Meta' || e.key === 'Control') next.meta = false;
      if (e.key === 'Shift') next.shift = false;
      if (e.key === 'Alt') next.alt = false;
    }
    const m = st.modifiers;
    if (next.shift !== m.shift || next.alt !== m.alt || next.meta !== m.meta || next.space !== m.space)
      rt.setState({ modifiers: next });
  }

  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('pointerleave', leave);
  win.addEventListener('keydown', key);
  win.addEventListener('keyup', key);
  return () => {
    root.removeEventListener('pointerdown', down);
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerup', up);
    root.removeEventListener('pointercancel', up);
    root.removeEventListener('pointerleave', leave);
    win.removeEventListener('keydown', key);
    win.removeEventListener('keyup', key);
  };
}

const pick = (b: Box): Box => ({ x: b.x, y: b.y, w: b.w, h: b.h });
