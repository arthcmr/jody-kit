// Story harness for the containers: a tiny stateful board (core applyOps) that draws container items through their
// declarations and their children as simple placeholders, positioned in world units. Not a story file.
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { Intent, Item, Op } from '../../src/board/core/types';
import { applyOps, type BoardState } from '../../src/board/core/model/store';
import { byOrder } from '../../src/board/core/layout/rect';
import { matrix as M } from '../../src/board/core/layout';
import { mockApi } from '../../src/board/react/mockApi';
import { STICKY_COLORS } from '../../src/tokens/colors';
import {
  ContainerViewProvider,
  LinkMember,
  LinkSetProvider,
  containerWidgets,
  linkTileView,
  type LinkSetServices,
} from 'jody-kit/items';

const DEFS = Object.fromEntries(containerWidgets.map((d) => [d.type, d]));

const STICKY: Record<string, { bg: string; ink: string }> = {
  yellow: STICKY_COLORS.butter,
  green: STICKY_COLORS.mint,
  pink: STICKY_COLORS.pink,
  blue: { bg: '#CFE6FF', ink: '#0B3A66' },
};

/** A sticky placeholder: just a colored card with its text (the notes unit draws the real one). */
function Placeholder({ it }: { it: Item }) {
  const d = it.data as { text?: string; color?: string; faded?: boolean; archived?: boolean };
  const c = STICKY[d.color || 'yellow'] || STICKY.yellow!;
  return (
    <div
      data-testid="placeholder"
      className="grid h-full w-full place-items-center rounded-[12px] p-3 text-center text-[14px] font-medium leading-snug shadow-card"
      style={{ background: c.bg, color: c.ink, opacity: d.faded || d.archived ? 0.45 : 1 }}
    >
      {d.text}
    </div>
  );
}

export interface MiniBoardProps {
  items: Item[];
  /** Camera zoom (sets --cam-z). */
  zoom?: number;
  /** Padding around the content, px. */
  pad?: number;
  intent?: Intent | null;
  /** The board's look settings (the `grip*` keys). */
  look?: Readonly<Record<string, number | string | boolean>>;
  services?: LinkSetServices;
  selected?: string[];
  /** Called with every transaction. */
  onOps?: (ops: Op[], label: string) => void;
  /** Extra things drawn in world space. */
  children?: ReactNode;
  /** Fixed view size instead of the content bounds. */
  size?: { w: number; h: number };
}

/** Renders items like a board would: containers first (zones are under cards), children on top. */
export function MiniBoard({
  items,
  zoom = 1,
  pad = 48,
  intent = null,
  look,
  services,
  selected = [],
  onOps,
  children,
  size,
}: MiniBoardProps) {
  const [st, setSt] = useState<BoardState>(() => ({
    items: Object.fromEntries(items.map((i) => [i.id, i])),
    order: items.map((i) => i.id),
  }));
  const list = st.order.map((id) => st.items[id]!).filter(Boolean);
  const apply = (ops: Op[], label: string) => {
    onOps?.(ops, label);
    setSt((s) => applyOps(s, ops));
  };
  const bounds = useMemo(() => {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const o of list) {
      const b =
        o.type === 'matrix'
          ? M.planArea(M.matrixBoxOf(o))
          : { x: o.x, y: o.y - (o.type === 'area' ? 36 / zoom : 0), w: o.w, h: o.h };
      x0 = Math.min(x0, b.x);
      y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.w);
      y1 = Math.max(y1, b.y + b.h);
    }
    return { x0, y0, x1, y1 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  const zones = list.filter((o) => DEFS[o.type] && !o.dock);
  // a calendar note waiting off the board (the Year view, another month) is not drawn, like on the board
  const rest = list.filter((o) => !DEFS[o.type] && !(o.data as { calAway?: boolean } | undefined)?.calAway);
  const draw = (o: Item) => {
    const def = DEFS[o.type];
    const kids = list.filter((k) => k.parent?.id === o.id).sort(byOrder);
    const api = mockApi(o, {
      children: kids,
      selected: selected.includes(o.id),
      onOps: apply,
      onChange: (next) => setSt((s) => ({ ...s, items: { ...s.items, [o.id]: next } })),
    });
    if (def) {
      const R = def.render;
      const extra =
        o.type === 'matrix'
          ? { cards: list.filter((k) => k.type === 'sticky') }
          : o.type === 'calendar'
            ? { notes: list.filter((k) => (k.data as { cal?: { id: string } }).cal?.id === o.id) }
            : {};
      return <R item={o} api={api} {...extra} />;
    }
    const parent = o.parent ? st.items[o.parent.id] : undefined;
    if (o.type === 'link' && linkTileView(o, parent))
      return <LinkMember item={o as never} api={api as never} parent={parent} />;
    return <Placeholder it={o} />;
  };
  const W = size?.w ?? (bounds.x1 - bounds.x0) * zoom + pad * 2;
  const H = size?.h ?? (bounds.y1 - bounds.y0) * zoom + pad * 2;
  const world: CSSProperties = {
    position: 'absolute',
    left: pad,
    top: pad,
    transformOrigin: '0 0',
    transform: `scale(${zoom}) translate(${-bounds.x0}px, ${-bounds.y0}px)`,
    ['--cam-z' as string]: zoom,
  };
  return (
    <ContainerViewProvider value={{ intent, zoom, look, selection: selected, today: '2026-01-14' }}>
      <LinkSetProvider services={services ?? {}}>
        <div
          data-jk="board"
          className="relative overflow-hidden rounded-[12px] bg-[color:var(--canvas)]"
          style={{
            width: W,
            height: H,
            backgroundImage: 'radial-gradient(circle, rgb(var(--ink-4) / 0.35) 1px, transparent 1.2px)',
            backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
          }}
        >
          <div style={world}>
            {[...zones, ...rest].map((o) => (
              <div
                key={o.id}
                data-item={o.id}
                className="group/item absolute"
                style={{ left: o.x, top: o.y, width: o.w, height: o.h }}
              >
                {draw(o)}
              </div>
            ))}
            {children}
          </div>
        </div>
      </LinkSetProvider>
    </ContainerViewProvider>
  );
}

/** Synthetic previews: a seeded delay, an image-less preview, or null for `fail` URLs. */
export const demoServices = (log: (m: string) => void = () => {}): LinkSetServices => ({
  fetchPreview: (url, signal) =>
    new Promise((res) => {
      const t = setTimeout(
        () =>
          res(
            url.includes('fail')
              ? null
              : {
                  title: `Page at ${new URL(url).hostname}`,
                  desc: 'A synthetic preview for the story.',
                  site: new URL(url).hostname,
                },
          ),
        600,
      );
      signal.addEventListener('abort', () => clearTimeout(t));
    }),
  addOpenTabs: async () => [
    { url: 'https://docs.example.org/handbook', title: 'Team handbook' },
    { url: 'https://tasks.example.org/board', title: 'Sprint board' },
  ],
  openUrl: (u) => log(`open ${u}`),
  notify: log,
});
