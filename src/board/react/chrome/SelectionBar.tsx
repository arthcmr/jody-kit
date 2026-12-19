// The floating bar over the selection (jody-app overlays/OnDemand.jsx: ContextBar for one card, MultiBar for several,
// LabBarButtons for unlink and fold). Its controls come from the selected items' capabilities, so any widget gets the
// right ones without code of its own. A custom bar (the notes unit's StickyBar, through `render`) can take its place
// for a selection; this layer then only positions it.
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown, Ellipsis, Link2, Lock, LockOpen, PanelRight, PanelRightClose, Trash2 } from 'lucide-react';
import type { Box, Item, ItemApi, MenuEntry, Point } from '../../core/types';
import { STICKY_COLORS, STICKY_ORDER, stickyKey, type StickyColorKey } from '../../../tokens/colors';
import { cx } from '../../../internal/cx';
import { useBoardState, useCamera, useController, useSelection } from '../context';
import type { BoardRuntime } from '../runtime';
import { ChromeMenu } from './ChromeMenu';
import { hintFor, withHint } from '../keymap';
import { boardMenuEntries, lockOps, menuHeading } from './entries';
import { useInGesture, useStoreVersion } from './hooks';
import { KEYS_OFF, chromeZ } from './isolate';
import { chromeLabels, type ChromeLabels } from './labels';
import { placeBar, unionBox } from './place';

/** What a custom bar renderer gets. */
export interface SelectionBarRenderProps {
  /** The selected items the bar is for (edges left out). */
  items: Item[];
  ids: string[];
  /** The ItemApi of the one selected item (null for several). StickyBar's adapter takes it: `stickyBarFor(api)`. */
  api: ItemApi | null;
  runtime: BoardRuntime;
}

export interface SelectionBarProps {
  /**
   * Draw the bar yourself for this selection: return a node to show it (positioned by this layer), null to show no
   * bar, or undefined to keep the generated one.
   */
  render?: (props: SelectionBarRenderProps) => ReactNode | undefined;
  /** Extra controls at the end of the generated bar, before Delete. */
  extra?: (props: SelectionBarRenderProps) => ReactNode;
  /** Which items count as notes (get the colour swatches). Default: kind 'note'. */
  isNote?: (item: Item, runtime: BoardRuntime) => boolean;
  /** Items that never get a bar (default: kind 'edge'). */
  skip?: (item: Item, runtime: BoardRuntime) => boolean;
  /** The quick colours shown in the bar (default butter, pink, mint, sky as in jody-app); the rest open under the chevron. */
  quickColors?: readonly StickyColorKey[];
  /** Px between the selection and the bar (default 26 for one item, 14 for several). */
  gap?: number;
  /** Visible strings. */
  labels?: Partial<ChromeLabels>;
  className?: string;
}

const QUICK: readonly StickyColorKey[] = ['butter', 'pink', 'mint', 'sky'];
const UNLINK_D = 'M9 7H7a5 5 0 0 0 0 10h2M15 7h2a5 5 0 0 1 4 8M8 12h3M3 3l18 18';
const FOLD_D = 'M6 15l6-6 6 6';

const icon = (on = false) =>
  cx(
    'jk-bar-btn flex h-7 w-7 items-center justify-center rounded-lg focus-ring',
    on ? 'bg-ink text-paper' : 'text-ink-3 hover:bg-paper-3 hover:text-ink',
  );
const Divider = () => <span aria-hidden className="jk-bar-sep mx-1 h-5 w-px bg-line" />;

function Svg({ d, size = 15, sw = 2, style }: { d: string; size?: number; sw?: number; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={style}
    >
      <path d={d} />
    </svg>
  );
}

const noteColor = (it: Item) => {
  const d = it.data as { color?: string; colorSet?: boolean };
  return stickyKey({ color: d.color, colorSet: d.colorSet, by: it.by });
};

/**
 * The selection bar: mount it as a child of <Board>. It follows the selection through pans and zooms, stays inside the
 * board, steps aside during drags and resizes, and hides while a card is being edited.
 */
export function SelectionBar({
  render,
  extra,
  isNote = (it, rt) => rt.kindsOf(it).includes('note'),
  skip = (it, rt) => it.type === 'edge' || rt.kindsOf(it).includes('edge'),
  quickColors = QUICK,
  gap,
  labels: labelsIn,
  className,
}: SelectionBarProps) {
  const c = useController();
  const rt = c.rt;
  const L = chromeLabels(labelsIn);
  const sel = useSelection();
  const cam = useCamera();
  useStoreVersion(rt);
  const gesture = useInGesture(rt);
  const editing = useBoardState((s) => !!s.editing && s.selection.includes(s.editing));
  const barRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [measured, setMeasured] = useState<{ w: number; h: number } | null>(null);
  const size = measured ?? { w: 0, h: 36 };
  const [colors, setColors] = useState(false);
  const [more, setMore] = useState<Point | null>(null);
  const selKey = sel.join(',');
  useLayoutEffect(() => {
    setColors(false);
    setMore(null);
  }, [selKey]);

  const items = sel.map((id) => rt.store.getItem(id)).filter((it): it is Item => !!it && !skip(it, rt));
  const ids = items.map((it) => it.id);
  const one = items.length === 1 ? items[0]! : null;
  const api = useMemo(() => (one ? rt.apiFor(one) : null), [rt, one]);
  const ctx: SelectionBarRenderProps = { items, ids, api, runtime: rt };
  const custom = items.length && render ? render(ctx) : undefined;

  // screen box of the selection: docked windows by their dock rect, the rest from the camera
  const box = ((): Box | null => {
    if (!items.length) return null;
    const docks = items.some((it) => it.dock) ? (rt.dockRects?.() ?? {}) : {};
    return unionBox(
      items.map((it) => {
        if (it.dock) return docks[it.id] ?? null;
        const b = rt.boxOf(it.id);
        if (!b) return null;
        return { x: b.x * cam.z + cam.x, y: b.y * cam.z + cam.y, w: b.w * cam.z, h: b.h * cam.z };
      }),
    );
  })();

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (!measured || w !== measured.w || h !== measured.h) setMeasured({ w, h });
  });

  const o = c.opts();
  const hidden = !box || gesture || editing || o.readOnly || custom === null;
  if (hidden) return null;

  const view = rt.camera.viewport();
  const place = placeBar(box, size, view, { gap: gap ?? (items.length > 1 ? 14 : 26) });
  const caps = items.map((it) => rt.capsOf(it));
  const notes = items.filter((it) => isNote(it, rt));
  const commit = (ops: Parameters<typeof c.commit>[0], label: string) => c.commit(ops, label);

  let body: ReactNode;
  if (custom !== undefined) body = custom;
  else {
    const n = items.length;
    const canLink =
      n > 1 && caps.every((k) => !!k.link) && !items.every((it) => it.glue && it.glue.g === items[0]!.glue?.g);
    const glued = items.some((it) => !!it.glue);
    const foldable = items.filter((_, i) => !!caps[i]!.fold);
    const folded = foldable.length > 0 && foldable.every((it) => it.fold);
    const dockable = one && caps[0]!.dock ? one : null;
    const locked = items.every((it) => it.locked);
    const current =
      notes.length && notes.every((it) => noteColor(it) === noteColor(notes[0]!)) ? noteColor(notes[0]!) : null;
    const paint = (key: string) =>
      commit(
        notes.map((it) => ({ op: 'patch' as const, id: it.id, set: {}, data: { color: key, colorSet: true } })),
        L.colour,
      );
    const swatch = (k: StickyColorKey, big = false) => {
      const col = STICKY_COLORS[k];
      return (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={current === k}
          aria-label={col.name}
          title={col.name}
          onClick={() => {
            paint(k);
            setColors(false);
          }}
          className={cx(
            'jk-bar-swatch shrink-0 rounded-full transition hover:scale-110 focus-ring',
            big ? 'h-7 w-7' : 'h-6 w-6',
            current === k && 'ring-2 ring-[color:var(--acc)] ring-offset-1 ring-offset-paper',
          )}
          style={{ background: col.bg, boxShadow: `inset 0 0 0 1px ${col.edge}` }}
        />
      );
    };
    body = (
      <>
        {n > 1 && (
          <>
            <span className="px-2 text-[12.5px] font-semibold text-ink-2">{L.selected(n)}</span>
            <Divider />
          </>
        )}
        {notes.length > 0 && (
          <>
            <div role="radiogroup" aria-label={L.colour} className="flex items-center gap-1">
              {quickColors.map((k) => swatch(k))}
            </div>
            <button
              type="button"
              onClick={() => setColors((v) => !v)}
              className="jk-bar-btn flex h-7 w-6 items-center justify-center rounded-lg text-ink-3 hover:bg-paper-3 hover:text-ink focus-ring"
              aria-label={L.moreColours}
              aria-expanded={colors}
              title={L.moreColours}
            >
              <ChevronDown size={14} className={cx('transition', colors && 'rotate-180')} aria-hidden />
            </button>
            {colors && (
              <div
                role="radiogroup"
                aria-label={L.colour}
                data-jk-part="colours"
                className="anim-fade-down absolute left-0 top-[calc(100%+6px)] z-10 grid grid-cols-5 gap-2 rounded-xl border border-line bg-paper p-3 shadow-pop"
              >
                {STICKY_ORDER.map((k) => swatch(k, true))}
              </div>
            )}
            <Divider />
          </>
        )}
        {canLink && (
          <button type="button" className={icon()} aria-label={L.link} title={L.link} onClick={() => rt.link(ids)}>
            <Link2 size={15} aria-hidden />
          </button>
        )}
        {glued && (
          <button
            type="button"
            className={icon()}
            aria-label={L.unlink}
            title={L.unlink}
            onClick={() => rt.unlink(ids)}
          >
            <Svg d={UNLINK_D} />
          </button>
        )}
        {foldable.length > 0 && (
          <button
            type="button"
            className={icon()}
            aria-label={folded ? L.unfold : L.fold}
            aria-expanded={!folded}
            title={withHint(folded ? L.unfold : L.fold, hintFor('fold', o.keymap))}
            onClick={() => foldable.forEach((it) => !!it.fold === folded && rt.toggleFold(it.id))}
          >
            <Svg
              d={FOLD_D}
              sw={2.2}
              style={{ transform: folded ? 'rotate(180deg)' : undefined, transition: 'transform 200ms ease' }}
            />
          </button>
        )}
        {dockable && (
          <button
            type="button"
            className={icon(!!dockable.dock)}
            aria-label={dockable.dock ? L.undock : L.dock}
            aria-pressed={!!dockable.dock}
            title={dockable.dock ? L.undock : L.dock}
            onClick={() =>
              dockable.dock
                ? rt.undock(dockable.id, rt.camera.screenToWorld(centre(view)))
                : rt.dock(dockable.id, 'right')
            }
          >
            {dockable.dock ? <PanelRightClose size={15} aria-hidden /> : <PanelRight size={15} aria-hidden />}
          </button>
        )}
        <button
          type="button"
          className={icon(locked)}
          aria-label={locked ? L.unlock : L.lock}
          aria-pressed={locked}
          title={locked ? L.unlock : L.lock}
          onClick={() => commit(lockOps(items, !locked), locked ? L.unlock : L.lock)}
        >
          {locked ? <Lock size={14} aria-hidden /> : <LockOpen size={14} aria-hidden />}
        </button>
        {extra?.(ctx)}
        <button
          ref={moreRef}
          type="button"
          className={icon(!!more)}
          aria-label={L.more}
          aria-haspopup="menu"
          aria-expanded={!!more}
          title={L.more}
          onClick={() => {
            if (more) return setMore(null);
            const r = moreRef.current?.getBoundingClientRect();
            const root = rt.root?.getBoundingClientRect();
            setMore(
              r && root ? { x: r.left - root.left, y: r.bottom - root.top + 6 } : { x: place.x, y: place.y + size.h },
            );
          }}
        >
          <Ellipsis size={15} aria-hidden />
        </button>
        {n > 1 ? (
          <button
            type="button"
            className="jk-bar-btn flex h-7 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-ink-3 hover:bg-paper-3 hover:text-loss focus-ring"
            aria-label={L.deleteN(n)}
            onClick={() => rt.remove(ids)}
          >
            <Trash2 size={14} aria-hidden /> {L.deleteN(n)}
          </button>
        ) : (
          <button
            type="button"
            className="jk-bar-btn flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 hover:bg-paper-3 hover:text-loss focus-ring"
            aria-label={L.delete}
            title={L.delete}
            onClick={() => rt.remove(ids)}
          >
            <Trash2 size={14} aria-hidden />
          </button>
        )}
      </>
    );
  }

  let menuEntries: MenuEntry[] = [];
  if (more)
    menuEntries = boardMenuEntries({
      rt,
      ids,
      labels: L,
      keymap: o.keymap,
      readOnly: o.readOnly,
      commit,
    }).filter((e) => e.id !== 'delete');

  return (
    <>
      <div
        ref={barRef}
        {...KEYS_OFF}
        role="toolbar"
        aria-label={items.length > 1 ? L.selected(items.length) : L.bar}
        data-jk="selection-bar"
        data-side={place.side}
        data-custom={custom !== undefined ? '' : undefined}
        className={cx('jk-selection-bar absolute', className)}
        style={{
          left: place.x,
          top: place.y,
          zIndex: chromeZ('--z-bar'),
          visibility: measured ? undefined : 'hidden',
        }}
      >
        {custom !== undefined ? (
          body
        ) : (
          <div className="anim-fade-up relative flex items-center gap-1 whitespace-nowrap rounded-xl border border-line bg-paper p-1 shadow-pop">
            {body}
          </div>
        )}
      </div>
      {more && menuEntries.length > 0 && (
        <ChromeMenu
          entries={menuEntries}
          heading={menuHeading(rt, ids, L)}
          label={L.more}
          at={more}
          flipFrom={more.y - 6 - size.h - 6}
          bounds={view}
          style={{ zIndex: chromeZ('--z-menu'), width: 250 }}
          onClose={(reason) => {
            setMore(null);
            if (reason === 'escape' || reason === 'tab') moreRef.current?.focus();
          }}
        />
      )}
    </>
  );
}

const centre = (v: { w: number; h: number }): Point => ({ x: v.w / 2, y: v.h / 2 });
