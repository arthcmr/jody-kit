// Keyboard: keymap actions (keymap.ts) run against the runtime, the Space hand, and the Ctrl key that tells a trackpad
// pinch from a Ctrl-wheel. Keys are taken on the board root (focus inside it), never while typing in a field or in the
// item being edited.
import type { Item } from '../core/types';
import type { BoardController } from './createRuntime';
import { isTyping, matchKey } from './keymap';
import type { SessionHandle } from './session';

const NUDGE = 8;
const NUDGE_FAR = 80;

/** Reading order: top to bottom in 40-unit rows, then left to right. */
export function readingOrder(items: readonly Item[]): string[] {
  return [...items].sort((a, b) => Math.round(a.y / 40) - Math.round(b.y / 40) || a.x - b.x).map((it) => it.id);
}

/** Install the action table on the controller. */
export function installActions(c: BoardController, session: () => SessionHandle | null): void {
  const rt = c.rt;
  const sel = () => c.state().selection;
  const one = () => (sel().length === 1 ? c.item(sel()[0]!) : undefined);
  const writable = () => !c.opts().readOnly;

  const resizeBy = (dw: number, dh: number) => {
    if (!writable()) return false;
    const ops = sel()
      .map((id) => c.item(id))
      .filter((it): it is Item => !!it && !!c.caps(it).resize && !it.dock)
      .map((it) => {
        const r = c.caps(it).resize as { min: { w: number; h: number } };
        return {
          op: 'patch' as const,
          id: it.id,
          set: {
            w: Math.max(r.min.w, it.w + dw),
            h: Math.max(r.min.h, it.h + dh),
            ...(dh ? { sized: { ...(it.sized || {}), h: true } } : {}),
          },
        };
      });
    if (!ops.length) return false;
    c.commit(ops, c.opts().labels.resize);
    return true;
  };

  const focusStep = (dir: 1 | -1) => {
    const ids = c.canvasOrder().filter((id) => !c.isZone(c.item(id)!));
    const order = readingOrder(ids.map((id) => c.item(id)!).filter(Boolean));
    if (!order.length) return false;
    const cur = c.state().focused ?? sel()[0] ?? null;
    const i = cur ? order.indexOf(cur) : -1;
    const next = order[(i + dir + order.length) % order.length] ?? order[0]!;
    rt.focusItem(next);
    return true;
  };

  const actions: Record<string, () => boolean | void> = {
    undo: () => rt.undo(),
    redo: () => rt.redo(),
    copy: () => (sel().length ? rt.copy() : false),
    cut: () => (sel().length && writable() ? rt.cut() : false),
    paste: () => (writable() ? rt.paste() : false),
    selectAll: () => rt.select(c.canvasOrder().filter((id) => !c.isZone(c.item(id)!))),
    duplicate: () => (sel().length && writable() ? void rt.duplicate(sel()) : false),
    link: () => (sel().length > 1 && writable() ? rt.link(sel()) : false),
    unlink: () => (sel().length && writable() ? rt.unlink(sel()) : false),
    zoomIn: () => rt.camera.zoomBy(1.25),
    zoomOut: () => rt.camera.zoomBy(0.8),
    zoom100: () => rt.camera.zoomTo(c.opts().settings.fullZoom),
    fit: () => rt.camera.fit(undefined, { animate: true }),
    wrapInSection: () => (writable() ? !!rt.wrapInSection(sel()) : false),
    focusNext: () => focusStep(1),
    focusPrev: () => focusStep(-1),
    nudgeLeft: () => (sel().length ? rt.nudge(sel(), -NUDGE, 0) : false),
    nudgeRight: () => (sel().length ? rt.nudge(sel(), NUDGE, 0) : false),
    nudgeUp: () => (sel().length ? rt.nudge(sel(), 0, -NUDGE) : false),
    nudgeDown: () => (sel().length ? rt.nudge(sel(), 0, NUDGE) : false),
    nudgeLeftFar: () => (sel().length ? rt.nudge(sel(), -NUDGE_FAR, 0) : false),
    nudgeRightFar: () => (sel().length ? rt.nudge(sel(), NUDGE_FAR, 0) : false),
    nudgeUpFar: () => (sel().length ? rt.nudge(sel(), 0, -NUDGE_FAR) : false),
    nudgeDownFar: () => (sel().length ? rt.nudge(sel(), 0, NUDGE_FAR) : false),
    narrower: () => resizeBy(-NUDGE, 0),
    wider: () => resizeBy(NUDGE, 0),
    shorter: () => resizeBy(0, -NUDGE),
    taller: () => resizeBy(0, NUDGE),
    contextMenu: () => (sel().length ? rt.openMenu(sel()) : false),
    sectionTool: () => {
      if (sel().length && writable()) return !!rt.wrapInSection(sel());
      rt.setTool(c.state().tool === 'section' ? 'select' : 'section');
    },
    toggleGuides: () => {
      c.guidesAlways = !c.guidesAlways;
    },
    toggleAllFolds: () => {
      const ids = sel().filter((id) => c.caps(c.item(id)!).fold);
      if (!ids.length || !writable()) return false;
      ids.forEach((id) => rt.toggleFold(id));
    },
    newSticky: () => {
      const t = c.opts().toolTypes.sticky;
      if (!t || !rt.defOf(t) || !writable()) return false;
      const id = rt.add(t);
      rt.select([id]);
      rt.setEditing(id);
    },
    newText: () => {
      const t = c.opts().toolTypes.text;
      if (!t || !rt.defOf(t) || !writable()) return false;
      const id = rt.add(t);
      rt.select([id]);
      rt.setEditing(id);
    },
    center: () => {
      if (!sel().length) return false;
      const bs = sel()
        .map((id) => rt.boxOf(id))
        .filter((b): b is NonNullable<typeof b> => !!b);
      if (!bs.length) return false;
      const x = Math.min(...bs.map((b) => b.x));
      const y = Math.min(...bs.map((b) => b.y));
      rt.camera.fit(
        { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y },
        { maxZoom: c.opts().settings.fullZoom },
      );
    },
    'tool:select': () => rt.setTool('select'),
    'tool:pan': () => rt.setTool('pan'),
    'tool:draw': () => (c.opts().toolTypes.draw ? rt.setTool('draw') : false),
    enter: () => {
      const it = one();
      if (!it || !writable()) return false;
      // steps under a note (a stored child); not for containers whose membership is by position
      const nest = c.caps(it).nest;
      if (nest && !nest.geometric) {
        const id = rt.addChild(it.id);
        if (id) {
          rt.select([id]);
          rt.setEditing(id);
        }
        return !!id;
      }
      rt.setEditing(it.id);
    },
    delete: () => (sel().length && writable() ? rt.remove(sel()) : false),
    escape: () => {
      const s = session();
      const st = c.state();
      if (s?.active()) return s.cancel();
      if (st.menu) return rt.closeMenu();
      if (st.editing) return rt.setEditing(null);
      if (st.selection.length) return rt.clearSelection();
      if (st.tool !== 'select') return rt.setTool('select');
      return false;
    },
  };

  c.runAction = (name) => {
    const f = actions[name];
    if (!f) return false;
    return f() !== false;
  };
}

/** Listen for keys on the board root; Space and Ctrl on the window while the pointer is over the board. */
export function attachKeys(c: BoardController, root: HTMLElement, session: SessionHandle): () => void {
  let inside = false;
  const editingTarget = (t: EventTarget | null) => {
    const ed = c.state().editing;
    const el = ed ? c.rt.elementFor(ed) : null;
    return !!el && t instanceof Node && el.contains(t);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || isTyping(e) || editingTarget(e.target)) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) session.setSpace(true);
      return;
    }
    const b = matchKey(e, c.opts().keymap);
    if (!b) return;
    if (c.runAction(b.action)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  const onWinDown = (e: KeyboardEvent) => {
    if (e.key === 'Control') session.setCtrl(true);
    if (e.code === 'Space' && inside && !root.contains(document.activeElement) && !isTyping(e)) {
      e.preventDefault();
      if (!e.repeat) session.setSpace(true);
    }
  };
  const onWinUp = (e: KeyboardEvent) => {
    if (e.key === 'Control') session.setCtrl(false);
    if (e.code === 'Space') session.setSpace(false);
  };
  const enter = () => (inside = true);
  const leave = () => (inside = false);
  root.addEventListener('keydown', onKey);
  root.addEventListener('pointerenter', enter);
  root.addEventListener('pointerleave', leave);
  window.addEventListener('keydown', onWinDown);
  window.addEventListener('keyup', onWinUp);
  const onBlur = () => session.setSpace(false);
  window.addEventListener('blur', onBlur);
  return () => {
    root.removeEventListener('keydown', onKey);
    root.removeEventListener('pointerenter', enter);
    root.removeEventListener('pointerleave', leave);
    window.removeEventListener('keydown', onWinDown);
    window.removeEventListener('keyup', onWinUp);
    window.removeEventListener('blur', onBlur);
  };
}
