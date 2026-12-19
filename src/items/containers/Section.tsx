import { useState, type CSSProperties } from 'react';
import { Brain, Lock } from 'lucide-react';
import type { DropPreview } from '../../board/core/types';
import type { WidgetRenderProps } from '../../board/react/defs';
import { isHex, strokeOf } from '../../tokens/colors';
import { DEFAULT_LOOK } from '../../board/core/model/settings';
import { IconSection } from '../../icons/board';
import { InlineEdit } from '../../primitives/InlineEdit';
import { cx } from '../../internal/cx';
import { useDropPreview, useLookNumber, useZoomAtLeast } from './context';
import type { SectionItem } from './types';

export interface SectionLabels {
  fallback: string;
  moveHint: string;
  lockedHint: (title: string) => string;
  name: string;
  locked: string;
  rename: string;
  /** Task section stages. */
  stages: Record<'working' | 'needs' | 'review' | 'done', string>;
  autonomy: Record<'auto' | 'ask' | 'suggest', string>;
  autonomyHint: Record<'auto' | 'ask' | 'suggest', string>;
  autonomyTitle: (hint: string) => string;
  taskHint: string;
  members: (n: number) => string;
}

export const SECTION_LABELS: SectionLabels = {
  fallback: 'Section',
  moveHint: 'Drag to move it, with what is inside',
  lockedHint: (t) => `${t} (locked)`,
  name: 'Section name',
  locked: 'Locked',
  rename: 'Rename',
  stages: { working: 'Jody is working', needs: 'Needs you', review: 'Ready for you', done: 'Done' },
  autonomy: { auto: 'Just do it', ask: 'Ask first', suggest: 'Suggest only' },
  autonomyHint: {
    auto: 'Jody acts after a 5 second countdown you can undo',
    ask: 'Jody prepares everything and waits for your click',
    suggest: 'Jody only prepares. Nothing leaves the board',
  },
  autonomyTitle: (h) => `Autonomy for this task: ${h}. Click to change.`,
  taskHint: 'Drag to move the task, click to focus it',
  members: (n) => `${n} card${n === 1 ? '' : 's'}`,
};

const AUT_NEXT = { auto: 'ask', ask: 'suggest', suggest: 'auto' } as const;

export interface SectionProps extends WidgetRenderProps<SectionItem> {
  /** Drop preview over the section. Default: read from ContainerViewProvider. */
  drop?: DropPreview | null;
  /** Camera zoom, as a scale (1 is 100%): decides whether the grip shows (`gripMinZ`). Default: the live camera from ContainerViewProvider, else its `zoom`, else 1. */
  zoom?: number;
  /** 'board' (Figma-like section) or 'task' (Jody's dashed task frame). Default from the item. */
  variant?: 'board' | 'task';
  /** Members count shown on the task tab. Default `api.children.length`. */
  count?: number;
  labels?: Partial<SectionLabels>;
  className?: string;
}

/** Variant of a section item: explicit, else 'task' for `section` items with a stage. */
export const sectionVariant = (item: SectionItem): 'board' | 'task' =>
  item.data.variant ?? (item.type === 'section' && item.data.stage ? 'task' : 'board');

/** Grip look: the `grip*` look settings read in one place. Every value may be 0 (`??`, never `||`). */
export interface SectionGripLook {
  len: number;
  lines: number;
  gap: number;
  stroke: number;
  x: number;
  y: number;
  tint: number;
  op: number;
  strip: number;
  follow: number;
  minZ: number;
}

const gripDefault = (k: string): number => {
  const v = DEFAULT_LOOK[k];
  return typeof v === 'number' ? v : 0;
};

/** The section grip's settings from the board's look (D-121 defaults when the board gives none). */
export function useSectionGripLook(): SectionGripLook {
  return {
    len: useLookNumber('gripLen', gripDefault('gripLen')),
    lines: Math.max(0, Math.round(useLookNumber('gripLines', gripDefault('gripLines')))),
    gap: useLookNumber('gripGap', gripDefault('gripGap')),
    stroke: useLookNumber('gripStroke', gripDefault('gripStroke')),
    x: useLookNumber('gripX', gripDefault('gripX')),
    y: useLookNumber('gripY', gripDefault('gripY')),
    tint: useLookNumber('gripTint', gripDefault('gripTint')),
    op: useLookNumber('gripOp', gripDefault('gripOp')),
    strip: useLookNumber('gripStrip', gripDefault('gripStrip')),
    follow: useLookNumber('gripFollow', gripDefault('gripFollow')),
    minZ: useLookNumber('gripMinZ', gripDefault('gripMinZ')),
  };
}

/** Brightness 0..1 of a `#rrggbb`. */
const luma = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

/**
 * The grip's colour (D-113): the `--grip` token on a white section (no fill, or a white one); on a coloured fill the
 * same hue, made darker by `tint` percent and richer (lighter on a dark fill), as a CSS relative colour.
 */
export function sectionGripColor(fill: string | undefined, tint: number): string {
  if (!isHex(fill)) return 'var(--grip)';
  const l = luma(fill);
  if (l > 0.995) return 'var(--grip)';
  const t = Math.max(0, Math.min(90, tint)) / 100;
  return l < 0.45 ? `oklch(from ${fill} calc(l + ${t}) c h)` : `oklch(from ${fill} calc(l - ${t}) calc(c * 2.4) h)`;
}

/** The grip's lines, top left inside the strip. Pure drawing from the look values. */
function GripLines({ look }: { look: SectionGripLook }) {
  const n = look.lines;
  const sw = look.stroke;
  const h = n ? sw + (n - 1) * (look.gap + sw) : 0;
  return (
    <svg
      width={look.len}
      height={h}
      viewBox={`0 0 ${look.len} ${h}`}
      style={{ overflow: 'visible', display: 'block' }}
      aria-hidden
    >
      {Array.from({ length: n }, (_, i) => {
        const y = sw / 2 + i * (look.gap + sw);
        return (
          <path
            key={i}
            d={`M${sw / 2} ${y}H${look.len - sw / 2}`}
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

/**
 * A section (items/Area.jsx, board/areas.js): a box in the theme's panel colour (white in light) with a colored inset stroke that stays 1.5 px on screen, and
 * its icon and name chips centred above it at constant screen size, at every zoom (D-96, D-99; the board sets `--cam-z`).
 * A strip along its top (marked `data-grip-strip`, the move handle) holds the grip, shown while the section is hovered
 * or selected and only from `gripMinZ` percent zoom (D-104, D-113, D-121). Something held over it shows the connect look.
 * The `task` variant is Jody's task section (tasks/Sections.jsx).
 */
export function Section({ item, api, drop, zoom, variant, count, labels: lp, className }: SectionProps) {
  const L = { ...SECTION_LABELS, ...lp };
  const v = variant ?? sectionVariant(item);
  const pv = useDropPreview(item.id, drop);
  const gl = useSectionGripLook();
  const gripOn = useZoomAtLeast(gl.minZ, zoom);
  const [edit, setEdit] = useState(false);
  const renaming = edit || api.editing;
  const d = item.data;
  const title = d.title || L.fallback;
  const stopRename = () => {
    setEdit(false);
    if (api.editing) api.setEditing(false);
  };

  if (v === 'task') {
    const done = d.stage === 'done';
    const color = done ? 'var(--ok)' : 'rgb(var(--jody))';
    const aut = d.aut || 'ask';
    const n = count ?? api.children.length;
    return (
      <div
        data-jk="section"
        data-variant="task"
        data-stage={d.stage}
        className={cx('group/item absolute inset-0', className)}
      >
        <div
          data-card="zone-flat"
          data-jk-part="box"
          className="absolute inset-0 rounded-[24px] border-2 border-dashed"
          style={{
            borderColor: pv ? 'var(--acc)' : color,
            background: done ? 'color-mix(in srgb, var(--ok) 5%, transparent)' : 'rgb(var(--jody) / 0.04)',
            boxShadow: api.selected ? '0 0 0 3px rgb(var(--jody) / 0.25)' : undefined,
          }}
        />
        <div
          data-jk-part="tab"
          className="pointer-events-auto absolute -top-[15px] left-5 flex max-w-[calc(100%-40px)] cursor-grab items-center gap-2 rounded-[10px] border-[1.5px] border-ink bg-paper py-1 pl-3 pr-1.5 text-[13px] shadow-card"
          title={L.taskHint}
        >
          <span
            className={cx(
              'h-2 w-2 shrink-0 rounded-full',
              d.stage === 'working' && 'animate-pulse motion-reduce:animate-none',
            )}
            style={{ background: color }}
          />
          <b className="truncate font-semibold text-ink">{d.title}</b>
          {d.stage && (
            <span
              className={cx(
                'shrink-0',
                d.stage === 'needs' || d.stage === 'review' ? 'font-semibold text-jody-ink' : 'text-ink-3',
              )}
            >
              · {L.stages[d.stage]}
            </span>
          )}
          {n > 0 && (
            <span data-jk-part="count" className="shrink-0 text-ink-3">
              · {L.members(n)}
            </span>
          )}
          {!done && (
            <button
              type="button"
              data-nodrag
              onClick={() => api.update({ aut: AUT_NEXT[aut] })}
              className="focus-ring h-6 shrink-0 rounded-md border border-line bg-paper-2 px-2 text-[11.5px] font-medium text-ink-2 hover:bg-paper-3"
              title={L.autonomyTitle(L.autonomyHint[aut])}
            >
              {L.autonomy[aut]}
            </button>
          )}
        </div>
      </div>
    );
  }

  // The kit's --ink holds RGB channels, so the token's `var(--ink, ...)` is not a color; read it as one here.
  const raw = strokeOf(d);
  const stroke = raw.startsWith('var(--ink') ? 'rgb(var(--ink))' : raw;
  // D-96: the stroke is gone while the section is selected or something is held over it
  const w = pv || api.selected ? 0 : 1.5;
  const tinted = (d.stroke || 'grey') !== 'grey';
  const chip =
    'flex h-[24px] min-w-0 items-center rounded-[6px] bg-[color:var(--chip)] px-2 text-[13px] font-semibold text-ink';
  // screen size = setting x zoom^follow, so board size = setting x zoom^(follow - 1): the strip and the grip scale by this
  const k = 'var(--grip-k)';
  return (
    <div
      data-jk="section"
      data-variant="board"
      data-selected={api.selected ? '' : undefined}
      className={cx('absolute inset-0', className)}
      style={
        {
          '--aw': item.w,
          '--grip-follow': gl.follow,
          '--grip-k': 'pow(max(var(--cam-z, 1), 0.05), calc(var(--grip-follow) - 1))',
        } as CSSProperties
      }
    >
      <div
        data-card="zone-flat"
        data-jk-part="box"
        data-hot={pv ? '' : undefined}
        className="absolute inset-0 rounded-[16px] transition-[box-shadow,background-color] duration-150 motion-reduce:transition-none"
        style={{
          // no chosen fill: the theme's panel colour (white in light, dark in dark), so a section follows the theme
          background: d.fill || 'var(--panel)',
          boxShadow: `inset 0 0 0 calc(${w}px / var(--cam-z, 1)) ${stroke}`,
        }}
      />
      {/* D-96: what is held over it shows the connect look: a dashed blue outline, a soft glow, the join slot's gradient */}
      {pv && <div data-jk-part="drop-look" aria-hidden className="jk-section-over" />}
      {gripOn && !item.locked && (
        <div
          data-jk-part="grip-strip"
          data-grip-strip=""
          className="pointer-events-auto absolute inset-x-0 top-0 cursor-grab rounded-t-[16px] active:cursor-grabbing"
          style={{ height: `calc(${gl.strip}px * ${k})` }}
          title={L.moveHint}
        >
          <span
            data-jk-part="grip"
            className="jk-section-grip absolute"
            style={
              {
                left: `calc(${gl.x}px * ${k})`,
                top: `calc(${gl.y}px * ${k})`,
                transform: `scale(${k})`,
                transformOrigin: '0 0',
                color: sectionGripColor(d.fill, gl.tint),
                '--jk-grip-op': gl.op / 100,
              } as CSSProperties
            }
          >
            <GripLines look={gl} />
          </span>
        </div>
      )}
      {/* the chips, centred over the section: the handle; their size does not follow the zoom */}
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-0 w-0 origin-top-left"
        style={{ transform: 'scale(calc(1 / var(--cam-z, 1)))' }}
      >
        <div
          data-jk-part="chips"
          className={cx(
            'jk-section-chips pointer-events-auto absolute left-0 top-0 flex w-max items-center gap-1',
            item.locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing',
          )}
          style={{
            transform: 'translate(-50%, calc(-100% - 6px))',
            maxWidth: 'max(140px, calc(var(--aw) * var(--cam-z, 1) * 1px - 16px))',
          }}
          title={item.locked ? L.lockedHint(title) : L.moveHint}
        >
          <span
            data-jk-part="icon"
            className="grid h-[24px] w-[28px] flex-none place-items-center rounded-[6px] text-ink-2"
            style={{ background: tinted ? `color-mix(in srgb, ${stroke} 22%, var(--chip))` : 'var(--chip)' }}
          >
            {d.brain ? <Brain size={15} /> : <IconSection size={15} />}
          </span>
          {renaming ? (
            <InlineEdit
              editing
              value={d.title || ''}
              label={L.name}
              maxLength={80}
              onCommit={(t) => api.update({ title: t.slice(0, 80) }, { label: L.rename })}
              onEditingChange={(on) => !on && stopRename()}
              inputClassName={cx(
                chip,
                '!h-[24px] w-[200px] !rounded-[6px] !border-0 !px-2 !text-[13px] outline outline-2 outline-[color:var(--acc)]',
              )}
            />
          ) : (
            <span
              data-jk-part="name"
              className={chip}
              title={title}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEdit(true);
              }}
            >
              <span className="truncate">{title}</span>
            </span>
          )}
          {item.locked && (
            <span
              data-jk-part="lock"
              className="grid h-[24px] w-[24px] flex-none place-items-center rounded-[6px] bg-[color:var(--chip)] text-ink-2"
              role="img"
              aria-label={L.locked}
            >
              <Lock size={13} />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
