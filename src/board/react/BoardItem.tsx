// One item on the canvas: the positioned wrapper of the DOM contract and the widget's content inside an error boundary.
// Each BoardItem subscribes to its own item (and its tab host and children when it has them) and to its own session
// slices, so a change to one item re-renders that item only.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { Item } from '../core/types';
import type { BoardController } from './createRuntime';
import { useSelected, useSessionSlice } from './context';
import { ItemErrorBoundary } from './ItemErrorBoundary';
import { autoHeightOf, transformOf } from './itemStyle';

const sameRefs = (a: readonly Item[], b: readonly Item[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const NONE: readonly Item[] = [];
const noop = () => () => {};

function useStoreItem(c: BoardController, id: string | undefined): Item | undefined {
  const sub = useCallback((l: () => void) => (id ? c.rt.store.subscribeItem(id, l) : () => {}), [c, id]);
  return useSelected(sub, () => (id ? c.item(id) : undefined), Object.is);
}

export interface BoardItemProps {
  id: string;
  controller: BoardController;
}

/** Internal: <Board> renders one per id in the render list. */
export const BoardItem = memo(function BoardItem({ id, controller: c }: BoardItemProps) {
  const item = useStoreItem(c, id);
  const hostId = item?.tab && item.tab.host !== id ? item.tab.host : undefined;
  const host = useStoreItem(c, hostId);
  const cp = item ? c.caps(item) : undefined;
  const parentLike = !!(cp && (cp.nest || cp.drop));
  // children (nesting parents and drop containers): re-render when one of them changes
  const subKids = useMemo(() => (parentLike ? c.rt.store.subscribe : noop), [c, parentLike]);
  const kids = useSelected(subKids, () => (parentLike ? c.childrenOf(id) : NONE), sameRefs);

  const selected = useSessionSlice(c, (s) => s.selection.includes(id));
  const editing = useSessionSlice(c, (s) => s.editing === id);
  const focused = useSessionSlice(c, (s) => s.focused === id);
  const overlay = useSessionSlice(c, (s) => !!s.overlay);
  const solo = useSessionSlice(c, (s) => s.selection.length === 1);
  const ref = useRef<HTMLDivElement | null>(null);

  const setRef = useCallback(
    (el: HTMLDivElement | null) => {
      ref.current = el;
      c.registerEl(id, el);
    },
    [c, id],
  );

  const auto = !!(item && cp && autoHeightOf(item, cp));

  // autoHeight: the content decides the height; commit it without an undo step
  useLayoutEffect(() => {
    const el = ref.current;
    if (!auto || !el || typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const check = () => {
      raf = 0;
      const it = c.item(id);
      if (!it || (c.state().phase !== 'idle' && c.state().active?.includes(id))) return;
      const h = Math.round(el.offsetHeight);
      if (h > 0 && Math.abs(h - it.h) > 1) c.commit([{ op: 'patch', id, set: { h } }], c.opts().labels.resize, 'none');
    };
    const ro = new ResizeObserver(() => {
      if (!raf)
        raf =
          typeof requestAnimationFrame === 'function'
            ? requestAnimationFrame(check)
            : (setTimeout(check, 16) as unknown as number);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    };
  }, [auto, c, id]);

  // Register in an effect too (not only in the ref callback): under React StrictMode the effects are torn down and
  // re-run once after mount while the ref callback is not called again, so a cleanup-only effect would forget the element
  // and every imperative gesture preview (drag, resize) would stop moving the card.
  useEffect(() => {
    if (ref.current) c.registerEl(id, ref.current);
    return () => c.registerEl(id, null);
  }, [c, id]);

  const api = useMemo(
    () => (item ? c.rt.apiFor(item) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [c, item, selected, editing, kids, cp],
  );
  const onError = useCallback((err: unknown) => c.opts().callbacks.onItemError?.(id, err), [c, id]);
  const onRemove = useCallback(() => c.rt.remove([id]), [c, id]);

  if (!item || !cp || !api) return null;
  const def = c.rt.defOf(item.type);
  // A gesture places the element imperatively (transient box). If React re-renders this item mid-gesture, keep that
  // preview: rendering the rest box here would snap the card back until release.
  const b = c.transient.get(id) ?? c.restBox(id) ?? { x: item.x, y: item.y, w: item.w, h: item.h };
  void host; // the host's box is read through restBox; subscribing keeps it fresh
  const zone = !!cp.zone;
  const labels = c.opts().labels;
  const Render = def?.render;
  const title =
    typeof item.data?.title === 'string'
      ? (item.data.title as string)
      : typeof item.data?.text === 'string'
        ? (item.data.text as string)
        : '';
  const name = `${def?.title ?? item.type}${title ? `: ${title.slice(0, 80)}` : ''}`;

  const style: CSSProperties = {
    position: 'absolute',
    left: 0,
    top: 0,
    width: b.w,
    height: auto ? 'auto' : b.h,
    minHeight: auto && cp.resize ? cp.resize.min.h : undefined,
    transform: transformOf(b),
    transformOrigin: '50% 50%',
    zIndex: c.zOf(id),
    // a container's body lets the pointer through to the board (a press there starts a marquee, as in the app); its
    // own parts opt back in with pointer-events: auto (header, title chip, column titles) and drag it
    pointerEvents: zone ? 'none' : undefined,
    // the plain selection ring when no handles overlay is mounted; hairline at any zoom
    // with an overlay (state.overlay) the board draws no ring at all, not even the browser's focus outline: the overlay
    // draws the selected ring and data-jk-part="focus-ring" from `focused`
    outline: overlay ? 'none' : selected || focused ? 'calc(2px / var(--cam-z, 1)) solid var(--acc)' : undefined,
    outlineOffset: !overlay && (selected || focused) ? 'calc(2px / var(--cam-z, 1))' : undefined,
    borderRadius: typeof cp.corner?.radius === 'number' ? cp.corner.radius : undefined,
  };

  return (
    <div
      ref={setRef}
      data-jk="board-item"
      data-id={id}
      data-type={item.type}
      data-selected={selected ? '' : undefined}
      data-solo={selected && solo ? '' : undefined}
      data-editing={editing ? '' : undefined}
      data-focused={focused ? '' : undefined}
      data-folded={item.fold ? '' : undefined}
      data-zone={zone ? '' : undefined}
      role="group"
      aria-roledescription={labels.itemRole}
      aria-label={selected ? `${name}, ${labels.selected}` : name}
      tabIndex={focused ? 0 : -1}
      style={style}
    >
      <div data-jk-part="body" style={{ position: 'relative', width: '100%', height: auto ? 'auto' : '100%' }}>
        <ItemErrorBoundary onError={onError} onRemove={c.opts().readOnly ? undefined : onRemove} labels={labels}>
          {Render ? <Render item={item} api={api} /> : null}
        </ItemErrorBoundary>
      </div>
    </div>
  );
});
