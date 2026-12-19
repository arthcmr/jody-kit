import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { arrowHead, curve, edgeCurve, type Card, type Curve, type EdgeData as GeomEdge } from '../../board/core/edges';
import { cx } from '../../internal/cx';
import type { EdgeData } from './types';

/** A line or arrow with its id. Legacy lines have `from` and `to`; arrows have `fs` and `to` + `ts` or `tx`, `ty`. */
export type EdgeRecord = EdgeData & { id: string };

/** A card's box in world units; `type` moves the line's end (a Text box by its title, a file card a fifth down). */
export type EdgeBox = Card;

/** Visible strings, with English defaults. */
export interface EdgeLayerLabels {
  /** Name of a line for assistive tech (default `Line`). */
  line?: string;
  /** Name of an arrow for assistive tech (default `Arrow`). */
  arrow?: string;
}

export interface EdgeLayerProps {
  /** Lines and arrows to draw. Ones whose cards are missing are skipped. */
  edges: readonly EdgeRecord[];
  /** Card boxes by id, in world units. */
  boxes: Readonly<Record<string, EdgeBox>>;
  /** Ids of selected edges. */
  selected?: readonly string[];
  /** A press on a line or arrow; `additive` is true with Shift. */
  onSelect?: (id: string, additive: boolean) => void;
  /** The remove chip, or Delete on a focused edge. */
  onRemove?: (id: string) => void;
  /** Arrow stroke width, world units (lab `arrowW`, default 2.5). */
  arrowWidth?: number;
  /** Arrow color (lab `arrowCol`; default the quiet grey from CSS). */
  arrowColor?: string;
  /** Length of the arrowhead's strokes (lab `arrowHead`, default 11). */
  arrowHeadSize?: number;
  /** Visible strings. */
  labels?: EdgeLayerLabels;
  /** Extra classes on the svg. */
  className?: string;
}

const ARROW_SELECTED = 'var(--jd-blue)';

const mid = (c: Pick<Curve, 'p' | 'q'>) => ({ x: Math.round((c.p.x + c.q.x) / 2), y: Math.round((c.p.y + c.q.y) / 2) });

function Chip({ x, y, onRemove }: { x: number; y: number; onRemove?: () => void }) {
  return (
    <g
      className="jk-edge-del"
      aria-hidden
      onPointerDown={(e: ReactPointerEvent) => {
        e.stopPropagation();
        onRemove?.();
      }}
    >
      <circle cx={x} cy={y} r="11" />
      <path
        d={`M${x - 4},${y - 4} L${x + 4},${y + 4} M${x + 4},${y - 4} L${x - 4},${y + 4}`}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

/**
 * The connector layer: lines between cards and arrows pulled from a card's side, in world space (put it in the board's
 * world element, under the cards). Presentational: selection and removal are callbacks.
 */
export function EdgeLayer({
  edges,
  boxes,
  selected = [],
  onSelect,
  onRemove,
  arrowWidth = 2.5,
  arrowColor,
  arrowHeadSize = 11,
  labels,
  className,
}: EdgeLayerProps) {
  const L = { line: 'Line', arrow: 'Arrow', ...labels };
  const get = (id: string) => boxes[id];
  const press = (id: string) => (e: ReactPointerEvent) => {
    e.stopPropagation();
    onSelect?.(id, e.shiftKey);
  };
  const keys = (id: string) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect?.(id, e.shiftKey);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected.includes(id)) {
      e.preventDefault();
      onRemove?.(id);
    }
  };
  const rows = edges.flatMap((e) => {
    const geom: GeomEdge = { from: e.from, to: e.to, fs: e.fs, fa: e.fa, ts: e.ts, tx: e.tx, ty: e.ty };
    // a legacy line needs both ends; an arrow may end at a point
    const a = get(e.from);
    const b = e.to ? get(e.to) : undefined;
    if (!a || (!e.fs && !b)) return [];
    const c = (e.fs ? edgeCurve(geom, get) : curve(a, b as Card)) as (Curve & { ang?: number }) | null;
    return c ? [{ e, c }] : [];
  });
  if (!rows.length) return null;
  return (
    <svg data-jk="edge-layer" className={cx('jk-edges', className)} width="1" height="1">
      {rows.map(({ e, c }) => {
        const on = selected.includes(e.id);
        const m = mid(c);
        if (e.fs) {
          const stroke = on ? ARROW_SELECTED : (arrowColor ?? 'var(--jk-edge-arrow)');
          const head = arrowHead(c.q, c.ang ?? 0, arrowHeadSize);
          return (
            <g
              key={e.id}
              className="jk-edge"
              data-kind="arrow"
              data-selected={on ? '' : undefined}
              role="button"
              tabIndex={0}
              aria-label={L.arrow}
              aria-pressed={on}
              onKeyDown={keys(e.id)}
            >
              <path
                d={c.d}
                fill="none"
                stroke="transparent"
                strokeWidth="18"
                className="jk-edge-hit"
                onPointerDown={press(e.id)}
              />
              {on && (
                <path
                  d={c.d}
                  fill="none"
                  stroke={ARROW_SELECTED}
                  strokeOpacity="0.35"
                  strokeWidth={arrowWidth + 7}
                  strokeLinecap="round"
                />
              )}
              <path
                className="jk-edge-line"
                d={c.d}
                fill="none"
                stroke={stroke}
                strokeWidth={arrowWidth}
                strokeLinecap="round"
              />
              <path
                d={head}
                fill="none"
                stroke={stroke}
                strokeWidth={arrowWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Chip x={m.x} y={m.y} onRemove={() => onRemove?.(e.id)} />
            </g>
          );
        }
        return (
          <g
            key={e.id}
            className="jk-edge"
            data-kind="line"
            data-selected={on ? '' : undefined}
            role="button"
            tabIndex={0}
            aria-label={L.line}
            aria-pressed={on}
            onKeyDown={keys(e.id)}
          >
            <path
              d={c.d}
              fill="none"
              stroke="transparent"
              strokeWidth="18"
              className="jk-edge-hit"
              onPointerDown={press(e.id)}
            />
            {on && (
              <path
                d={c.d}
                fill="none"
                stroke="var(--acc)"
                strokeOpacity="0.25"
                strokeWidth="10"
                strokeLinecap="round"
              />
            )}
            <path
              className="jk-edge-line"
              d={c.d}
              fill="none"
              stroke="var(--acc)"
              strokeWidth={on ? 3.5 : 2.5}
              strokeLinecap="round"
            />
            <circle cx={c.p.x} cy={c.p.y} r="5" fill="var(--panel)" stroke="var(--acc)" strokeWidth="2.5" />
            <circle cx={c.q.x} cy={c.q.y} r="5" fill="var(--acc)" />
            <Chip x={m.x} y={m.y} onRemove={() => onRemove?.(e.id)} />
          </g>
        );
      })}
    </svg>
  );
}
