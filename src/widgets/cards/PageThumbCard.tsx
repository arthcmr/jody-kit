import { forwardRef, useMemo, type HTMLAttributes, type ReactNode } from 'react';
import { ArrowUpRight, Globe } from 'lucide-react';
import { cx } from '../../internal/cx';

/** One shape of the page, in board units. */
export interface PageThumbItem {
  id: string;
  /** Kind: sticky, text, stroke, area, frame, section, matrix, or any other (drawn as a box). */
  type: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  /** Text of a sticky or text item. */
  text?: string;
  /** Points of a stroke, relative to x and y. */
  points?: [number, number][];
  /** Sticky fill, edge and text colors (any CSS color). */
  fill?: string;
  edge?: string;
  ink?: string;
}

export type PageThumbStatus = 'ready' | 'loading' | 'empty' | 'error';

export interface PageThumbCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Page title. */
  title: string;
  /** Text at the right of the header, for example "Global page" or "You edit this". */
  badge?: ReactNode;
  /** Shapes of the page. */
  items?: PageThumbItem[];
  /** Loading, empty and error come from the data; with `ready` the shapes are drawn. */
  status?: PageThumbStatus;
  /** Error text shown over the picture. */
  errorText?: string;
  /** Open pressed. */
  onOpen?: () => void;
  /** Width of the picture in px. Defaults to 342 (a 360px card). */
  width?: number;
  /** Height of the picture in px. Defaults to 200. */
  height?: number;
  /** Slot under the picture. */
  footer?: ReactNode;
}

export interface ThumbLayout {
  shown: PageThumbItem[];
  k: number;
  ox: number;
  oy: number;
}

/** Fits the page's items into a w by h picture (pages/PageThumb.jsx `layout`). Pure. */
export function layoutPageThumb(items: PageThumbItem[] | undefined, w: number, h: number, pad = 10): ThumbLayout {
  const shown = (items || []).filter(
    (it) => Number.isFinite(it.x) && Number.isFinite(it.y) && it.type !== 'sticker' && it.type !== 'edge',
  );
  if (!shown.length) return { shown: [], k: 1, ox: 0, oy: 0 };
  const x0 = Math.min(...shown.map((i) => i.x));
  const y0 = Math.min(...shown.map((i) => i.y));
  const x1 = Math.max(...shown.map((i) => i.x + (i.w || 0)));
  const y1 = Math.max(...shown.map((i) => i.y + (i.h || 0)));
  const k = Math.min((w - pad * 2) / Math.max(1, x1 - x0), (h - pad * 2) / Math.max(1, y1 - y0), 0.5);
  const ox = pad + (w - pad * 2 - (x1 - x0) * k) / 2 - x0 * k;
  const oy = pad + (h - pad * 2 - (y1 - y0) * k) / 2 - y0 * k;
  return { shown, k, ox, oy };
}

const firstWords = (t: string | undefined) =>
  String(t || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);

/** A small live picture of another page (pages/PageThumb.jsx): header with title and Open, shapes drawn as boxes, stickies with their first words. */
export const PageThumbCard = forwardRef<HTMLDivElement, PageThumbCardProps>(function PageThumbCard(
  {
    title,
    badge = 'Global page',
    items,
    status = 'ready',
    errorText = 'The page is not available right now.',
    onOpen,
    width = 342,
    height = 200,
    footer,
    className,
    ...rest
  },
  ref,
) {
  const W = Math.max(200, width);
  const H = height;
  const L = useMemo(() => layoutPageThumb(items, W, H), [items, W, H]);
  const state: PageThumbStatus = status === 'ready' && items && items.length === 0 ? 'empty' : status;
  return (
    <div ref={ref} data-jk="page-thumb-card" data-state={state} className={cx('jk-thumb', className)} {...rest}>
      <div className="flex h-12 shrink-0 items-center gap-2 px-4">
        <Globe size={15} className="shrink-0 text-[color:var(--mute)]" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{title}</span>
        <span className="shrink-0 text-[11.5px] text-[color:var(--mute)]">{badge}</span>
        <button
          type="button"
          data-nodrag
          onClick={onOpen}
          className="focus-ring flex h-7 items-center gap-1 rounded-[7px] px-2 text-[12.5px] font-medium text-[color:var(--acc-ink)] hover:bg-[color:var(--panel2)]"
          aria-label={`Open ${title}`}
        >
          Open <ArrowUpRight size={13} aria-hidden />
        </button>
      </div>
      <div className="jk-thumb-pic" style={{ height: H }}>
        {state === 'loading' && (
          <div className="jk-thumb-note" role="status">
            Loading the page
          </div>
        )}
        {state === 'error' && (
          <div className="jk-thumb-note" role="alert">
            {errorText}
          </div>
        )}
        {state === 'empty' && <div className="jk-thumb-note">Nothing on this page yet.</div>}
        {state === 'ready' && L.shown.length > 0 && (
          <svg
            width="100%"
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMid meet"
            className="absolute inset-0"
            role="img"
            aria-label={`${title}: ${L.shown.length} things`}
          >
            {L.shown.map((o) => {
              const x = o.x * L.k + L.ox;
              const y = o.y * L.k + L.oy;
              const w = Math.max(2, (o.w || 0) * L.k);
              const h = Math.max(2, (o.h || 0) * L.k);
              if (o.type === 'stroke' && o.points) {
                const d = o.points
                  .map(([px, py], i) => `${i ? 'L' : 'M'}${(x + px * L.k).toFixed(1)} ${(y + py * L.k).toFixed(1)}`)
                  .join('');
                return (
                  <path key={o.id} d={d} fill="none" stroke="rgb(var(--ink))" strokeWidth={1.2} strokeLinecap="round" />
                );
              }
              if (o.type === 'sticky') {
                const words = firstWords(o.text);
                const fs = Math.max(6, Math.min(11, h / 5));
                return (
                  <g key={o.id}>
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      rx={Math.min(4, w / 8)}
                      fill={o.fill || 'var(--panel2)'}
                      stroke={o.edge || 'var(--pline)'}
                      strokeWidth={0.6}
                    />
                    {words && w > 26 && (
                      <foreignObject x={x + 3} y={y + 2} width={w - 6} height={h - 4}>
                        <div
                          style={{
                            fontSize: fs,
                            lineHeight: 1.15,
                            color: o.ink || 'rgb(var(--ink))',
                            overflow: 'hidden',
                            height: '100%',
                            wordBreak: 'break-word',
                          }}
                        >
                          {words}
                        </div>
                      </foreignObject>
                    )}
                  </g>
                );
              }
              if (o.type === 'text') {
                const fs = Math.max(6, Math.min(12, h / 2));
                return (
                  <text key={o.id} x={x} y={y + fs} fontSize={fs} fill="rgb(var(--ink))">
                    {firstWords(o.text)}
                  </text>
                );
              }
              const outline = o.type === 'area' || o.type === 'frame' || o.type === 'section' || o.type === 'matrix';
              return (
                <rect
                  key={o.id}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={3}
                  fill={outline ? 'none' : 'var(--panel)'}
                  stroke="rgb(var(--line))"
                  strokeWidth={outline ? 1 : 0.8}
                  strokeDasharray={o.type === 'area' ? '3 2' : undefined}
                />
              );
            })}
          </svg>
        )}
      </div>
      {footer}
    </div>
  );
});
