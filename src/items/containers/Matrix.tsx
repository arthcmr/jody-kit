import { useId } from 'react';
import type { DropPreview, Item } from '../../board/core/types';
import type { WidgetRenderProps } from '../../board/react/defs';
import { matrix as M } from '../../board/core/layout';
import { matrixTags } from '../../tokens/palette';
import { cx } from '../../internal/cx';
import { useDropPreview } from './context';
import { ON_TINT, ZONE_BG } from './tones';
import type { MatrixItem } from './types';

type ZoneKey = M.ZoneKey;
const KEYS: ZoneKey[] = ['inbox', ...M.QUADRANT_KEYS, 'jody'];

/** Tag colors (items/Matrix.jsx:10). */
const TAG: Record<ZoneKey, { bg: string; ink: string; border?: boolean }> = {
  later: { bg: 'var(--inkp)', ink: 'var(--panel)' },
  now: { bg: matrixTags.now.bg, ink: matrixTags.now.fg },
  eliminate: { bg: matrixTags.eliminate.bg, ink: matrixTags.eliminate.fg },
  delegate: { bg: matrixTags.delegate.bg, ink: matrixTags.delegate.fg },
  inbox: { bg: 'var(--panel2)', ink: 'rgb(var(--ink))', border: true },
  jody: { bg: matrixTags.jody.bg, ink: matrixTags.jody.fg },
};
/** Accent of each zone when hot. Quadrants use their tag; `later` follows the ink. */
const ACCENT: Record<ZoneKey, string> = {
  later: 'var(--inkp)',
  now: matrixTags.now.bg,
  eliminate: matrixTags.eliminate.bg,
  delegate: matrixTags.delegate.bg,
  inbox: 'var(--acc)',
  jody: matrixTags.jody.bg,
};

export interface MatrixLabels {
  zones: Record<ZoneKey, { label: string; hint: string }>;
  moveHint: string;
  importance: string;
  urgency: string;
  emptyQuadrant: string;
  emptyInbox: string;
  emptyJody: string;
  dropTo: (label: string) => string;
  dropJody: string;
}

export const MATRIX_LABELS: MatrixLabels = {
  zones: { ...M.QUADRANTS, ...M.ZONES },
  moveHint: 'Drag to move the plan',
  importance: 'Importance',
  urgency: 'Urgency',
  emptyQuadrant: 'Drag cards here',
  emptyInbox: 'Nothing to sort. Type below or press N.',
  emptyJody: 'Not sure what to do with a card? Drop it here. Jody works it out and checks in with you.',
  dropTo: (l) => `Drop to move to ${l}`,
  dropJody: 'Drop and Jody takes it',
};

export interface MatrixProps extends WidgetRenderProps<MatrixItem> {
  /** Drop preview (its `slot` is the zone key). Default: read from ContainerViewProvider. */
  drop?: DropPreview | null;
  /** Cards on the plan board, to count per zone. Default `api.children`. */
  cards?: Item[];
  /** Cards per zone, when the host counts them itself. */
  counts?: Partial<Record<ZoneKey, number>>;
  labels?: Partial<MatrixLabels>;
  className?: string;
}

/**
 * The planning matrix (items/Matrix.jsx): the Eisenhower quadrants with "To sort" on the left and "Jody, figure it out"
 * on the right (outside the item box, as in the app), axes and labels. Panels only draw; their headers move it.
 */
export function Matrix({ item, api, drop, cards, counts: countsProp, labels: lp, className }: MatrixProps) {
  const L = { ...MATRIX_LABELS, ...lp };
  const pv = useDropPreview(item.id, drop);
  const hot = pv && typeof pv.slot === 'string' ? (pv.slot as ZoneKey) : null;
  const zonesOn = item.data.zones !== false;
  const origin: M.MatrixBox = {
    x: 0,
    y: 0,
    w: item.w,
    h: item.h,
    ...(item.data.inboxW ? { inboxW: item.data.inboxW } : {}),
    ...(item.data.jodyW ? { jodyW: item.data.jodyW } : {}),
  };
  const box: M.MatrixBox = { ...M.matrixBoxOf(item) };
  const counts: Record<ZoneKey, number> = { inbox: 0, later: 0, now: 0, eliminate: 0, delegate: 0, jody: 0 };
  if (countsProp) Object.assign(counts, countsProp);
  else
    for (const c of cards ?? api.children) {
      const d = c.data as { faded?: boolean };
      if (c.type !== 'sticky' || d.faded || (c.parent && c.parent.id !== item.id)) continue;
      const k = M.zoneOf(box, c, zonesOn);
      if (k) counts[k]++;
    }
  const marker = `jk-ah-${useId().replace(/:/g, '')}`;
  return (
    <div data-jk="matrix" className={cx('relative h-full w-full', className)}>
      {KEYS.map((k) => {
        const zone = k === 'inbox' || k === 'jody';
        if (zone && !zonesOn) return null;
        const r = M.zoneRect(origin, k);
        const meta = L.zones[k];
        const tag = TAG[k];
        const on = hot === k;
        const accent = ACCENT[k];
        const n = counts[k];
        return (
          <div
            key={k}
            data-jk-part="zone"
            data-zone={k}
            data-hot={on ? '' : undefined}
            className="absolute rounded-[18px] border-[1.5px] transition-[background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none"
            style={{
              left: r.x + 5,
              top: r.y + 5,
              width: r.w - 10,
              height: r.h - 10,
              borderStyle: on ? 'solid' : 'dashed',
              borderColor: on
                ? accent
                : k === 'jody'
                  ? `color-mix(in srgb, ${matrixTags.jody.bg} 45%, var(--pline))`
                  : 'var(--pline)',
              background: on
                ? `color-mix(in srgb, ${accent} 12%, var(--panel))`
                : k === 'jody'
                  ? `color-mix(in srgb, ${matrixTags.jody.bg} 6%, ${ZONE_BG})`
                  : ZONE_BG,
              boxShadow: on ? `0 0 0 5px color-mix(in srgb, ${accent} 14%, transparent)` : 'none',
            }}
          >
            <div
              className="pointer-events-auto absolute inset-x-0 top-0 flex h-[44px] cursor-grab items-center gap-2 border-b border-[color:var(--pline)] px-3.5"
              title={L.moveHint}
            >
              <span
                className="jk-tag"
                style={{ background: tag.bg, color: tag.ink, border: tag.border ? '1px solid var(--pline)' : 0 }}
              >
                {meta.label}
              </span>
              <span className="truncate text-[13px] text-[color:var(--mute)]">{meta.hint}</span>
              <em
                data-jk-part="count"
                className="ml-auto rounded-full border border-[color:var(--pline)] px-2 text-[12px] not-italic text-[color:var(--mute)]"
              >
                {n}
              </em>
            </div>
            {on ? (
              <span
                className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold shadow-card"
                style={{ background: accent, color: ON_TINT }}
              >
                {pv?.label ?? (k === 'jody' ? L.dropJody : L.dropTo(meta.label))}
              </span>
            ) : (
              !n && (
                <p className="absolute inset-x-6 top-1/2 m-0 -translate-y-1/2 text-center text-[13px] text-[color:var(--mute)]">
                  {k === 'jody' ? L.emptyJody : zone ? L.emptyInbox : L.emptyQuadrant}
                </p>
              )
            )}
          </div>
        );
      })}
      <svg
        className="pointer-events-none absolute inset-0 overflow-visible"
        width={item.w}
        height={item.h}
        aria-hidden="true"
      >
        <defs>
          <marker
            id={marker}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path
              d="M1 1 L8 5 L1 9"
              fill="none"
              stroke="rgb(var(--ink-4))"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </marker>
        </defs>
        <line
          x1={M.MATRIX.axisL - 12}
          y1={item.h - M.MATRIX.axisB + 8}
          x2={M.MATRIX.axisL - 12}
          y2={6}
          stroke="rgb(var(--ink-4))"
          strokeWidth="1.4"
          markerEnd={`url(#${marker})`}
        />
        <line
          x1={M.MATRIX.axisL - 12}
          y1={item.h - M.MATRIX.axisB + 8}
          x2={item.w - 4}
          y2={item.h - M.MATRIX.axisB + 8}
          stroke="rgb(var(--ink-4))"
          strokeWidth="1.4"
          markerEnd={`url(#${marker})`}
        />
      </svg>
      <div
        className="pointer-events-auto absolute cursor-grab text-[12px] font-medium tracking-wide text-ink-3"
        style={{
          left: -2,
          top: (item.h - M.MATRIX.axisB) / 2,
          transform: 'translate(-50%, -50%) rotate(-90deg) translateY(10px)',
        }}
      >
        {L.importance}
      </div>
      <div
        className="pointer-events-auto absolute cursor-grab text-[12px] font-medium tracking-wide text-ink-3"
        style={{
          left: M.MATRIX.axisL + (item.w - M.MATRIX.axisL) / 2,
          top: item.h - 16,
          transform: 'translateX(-50%)',
        }}
      >
        {L.urgency}
      </div>
    </div>
  );
}
