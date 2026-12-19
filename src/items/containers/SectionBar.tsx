import { forwardRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import { Brain, ChevronDown, LayoutGrid, Lock, Pencil, Sparkles, Trash2, Unlock } from 'lucide-react';
import { RAINBOW_GRADIENT, SECTION_FILLS, SECTION_STROKE_HEX, isHex, type SectionStrokeKey } from '../../tokens/colors';
import { cx } from '../../internal/cx';
import type { SectionData } from './types';

const STROKE_KEYS = Object.keys(SECTION_STROKE_HEX) as SectionStrokeKey[];

export interface SectionBarLabels {
  bar: string;
  fill: string;
  stroke: string;
  rename: string;
  tidy: string;
  tidyHint: string;
  brain: string;
  brainOn: string;
  brainOff: string;
  lock: string;
  unlock: string;
  lockHint: string;
  unlockHint: string;
  ask: string;
  remove: string;
  anyColor: string;
}

export const SECTION_BAR_LABELS: SectionBarLabels = {
  bar: 'Section',
  fill: 'Fill colour',
  stroke: 'Stroke colour',
  rename: 'Rename',
  tidy: 'Tidy',
  tidyHint: 'Tidy: pack what is inside into a neat block, and fit the section to it',
  brain: 'Brain',
  brainOn: 'Jody reads what is in this section when you ask. Click to stop.',
  brainOff: 'Make it a Brain: Jody reads what is in it when you ask',
  lock: 'Lock',
  unlock: 'Unlock',
  lockHint: 'Lock: it stays where it is, at its size (what is inside can still move)',
  unlockHint: 'Unlock: move and resize it again',
  ask: 'Ask Jody',
  remove: 'Delete the section (keeps what is inside)',
  anyColor: 'Any colour',
};

/** Where the bar sits on screen: the space under the top bar, the lift above the section's top edge and the side margin (overlays/OnDemand.jsx SectionBar, D-99). */
export const SECTION_BAR_PLACE = { minTop: 72, lift: 96, sideMargin: 240 } as const;

/**
 * Screen position of the bar for a section whose top middle is at `anchor` (screen px). It always sits above the
 * section, over its name, and is pinned under the top bar when the section's top is off screen; never below it. `left`
 * is the bar's middle (translate it by -50%). `viewportW` defaults to the window's width.
 */
export function sectionBarPlace(
  anchor: { x: number; y: number },
  viewportW: number = typeof window === 'undefined' ? 1280 : window.innerWidth,
): { left: number; top: number } {
  const { minTop, lift, sideMargin } = SECTION_BAR_PLACE;
  return {
    left: Math.min(Math.max(anchor.x, sideMargin), Math.max(sideMargin, viewportW - sideMargin)),
    top: Math.max(minTop, anchor.y - lift),
  };
}

export interface SectionBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /**
   * Screen position (px) of the top middle of the selected section. When given, the bar is fixed on screen at
   * `sectionBarPlace(anchor)`: above the section, pinned under the top bar when its top is off screen. Without it the
   * bar is inline and the board places it.
   */
  anchor?: { x: number; y: number };
  /** The section's data: stroke, fill, brain. */
  value: Pick<SectionData, 'stroke' | 'fill' | 'brain'>;
  /** Whether the section is locked (an item field). */
  locked?: boolean;
  /** A color, Brain or lock change. `live` is true while the custom picker is dragged (fold into one undo step). */
  onChange: (
    patch: Partial<Pick<SectionData, 'stroke' | 'fill' | 'brain'>> & { locked?: boolean },
    live?: boolean,
  ) => void;
  /** Rename: the board starts editing the name chip (`api.setEditing(true)`). */
  onRename?: () => void;
  /** Tidy what is inside. Hidden when absent. */
  onTidy?: () => void;
  /** Ask Jody about what is inside. Hidden when absent. */
  onAskJody?: () => void;
  /** Delete the section, keeping what is inside. Hidden when absent. */
  onDelete?: () => void;
  labels?: Partial<SectionBarLabels>;
}

interface Swatch {
  v: string;
  hex: string;
  name?: string;
}

function Swatches({
  list,
  value,
  ring,
  onPick,
  label,
  anyColor,
}: {
  list: Swatch[];
  value: string;
  ring?: boolean;
  onPick: (v: string, live: boolean, close: boolean) => void;
  label: string;
  anyColor: string;
}) {
  const known = list.some((c) => c.v === value);
  const custom = !known && isHex(value);
  return (
    <div
      data-jk-part="swatches"
      className="anim-fade-down absolute left-0 top-[calc(100%+6px)] z-10 rounded-xl border border-line bg-paper p-3 shadow-pop"
    >
      <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={label}>
        {list.map((c) => (
          <button
            key={c.v}
            type="button"
            role="radio"
            aria-checked={value === c.v}
            aria-label={c.name || c.v}
            title={c.name || c.v}
            onClick={() => onPick(c.v, false, true)}
            className={cx(
              'jk-swatch focus-ring h-7 w-7 rounded-full transition hover:scale-110 motion-reduce:transition-none',
              ring ? 'jk-swatch-ring' : 'jk-swatch-fill',
              value === c.v && 'ring-2 ring-[color:var(--acc)] ring-offset-2 ring-offset-paper',
            )}
            style={ring ? ({ '--jk-swatch': c.hex } as CSSProperties) : { background: c.hex }}
          />
        ))}
        <label
          title={anyColor}
          className={cx(
            'relative grid h-7 w-7 cursor-pointer place-items-center rounded-full transition hover:scale-110 motion-reduce:transition-none',
            custom && 'ring-2 ring-[color:var(--acc)] ring-offset-2 ring-offset-paper',
          )}
          style={{ background: RAINBOW_GRADIENT }}
        >
          {custom && <span className="jk-swatch-dot h-3.5 w-3.5 rounded-full border-2" style={{ background: value }} />}
          <input
            type="color"
            aria-label={anyColor}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            value={isHex(value) ? value : SECTION_STROKE_HEX.purple}
            onInput={(e) => onPick((e.target as HTMLInputElement).value, true, false)}
            onChange={(e) => onPick(e.target.value, false, false)}
          />
        </label>
      </div>
    </div>
  );
}

/**
 * The bar above a selected section (overlays/OnDemand.jsx SectionBar, D-63/D-65): fill and stroke swatches (five to a
 * row, then any colour), Rename, Tidy, Brain, Lock, Ask Jody and Delete. Presentational: the board places it and
 * writes the patches.
 */
export const SectionBar = forwardRef<HTMLDivElement, SectionBarProps>(function SectionBar(
  { value, locked, anchor, onChange, onRename, onTidy, onAskJody, onDelete, labels: lp, className, style, ...rest },
  ref,
) {
  const L = { ...SECTION_BAR_LABELS, ...lp };
  const [pop, setPop] = useState<'stroke' | 'fill' | null>(null);
  const stroke = value.stroke || 'grey';
  const fill = value.fill || SECTION_FILLS[0]!;
  const strokeHex = isHex(stroke)
    ? stroke
    : (SECTION_STROKE_HEX as Record<string, string>)[stroke] || SECTION_STROKE_HEX.grey;
  const btn = (on: boolean) =>
    cx(
      'focus-ring flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-medium',
      on ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-3 hover:text-ink',
    );
  const pick = (field: 'stroke' | 'fill') => (v: string, live: boolean, close: boolean) => {
    onChange({ [field]: v }, live);
    if (close) setPop(null);
  };
  return (
    <div
      ref={ref}
      data-jk="section-bar"
      role="toolbar"
      aria-label={L.bar}
      className={cx(anchor ? 'fixed z-[var(--z-bar)]' : 'relative inline-flex', className)}
      style={anchor ? { ...sectionBarPlace(anchor), transform: 'translateX(-50%)', ...style } : style}
      onPointerDown={anchor ? (e) => e.stopPropagation() : undefined}
      {...rest}
    >
      <div className="anim-fade-up relative flex items-center gap-1 whitespace-nowrap rounded-xl border border-line bg-paper p-1 shadow-pop">
        <button
          type="button"
          onClick={() => setPop((o) => (o === 'fill' ? null : 'fill'))}
          className={btn(false)}
          aria-label={L.fill}
          aria-expanded={pop === 'fill'}
          title={L.fill}
        >
          <span className="jk-swatch-fill h-[18px] w-[18px] rounded-full" style={{ background: fill }} />
          <ChevronDown
            size={13}
            className={cx('transition motion-reduce:transition-none', pop === 'fill' && 'rotate-180')}
          />
        </button>
        <button
          type="button"
          onClick={() => setPop((o) => (o === 'stroke' ? null : 'stroke'))}
          className={btn(false)}
          aria-label={L.stroke}
          aria-expanded={pop === 'stroke'}
          title={L.stroke}
        >
          <span
            className="jk-swatch-ring jk-swatch-ring-sm h-[18px] w-[18px] rounded-full"
            style={{ '--jk-swatch': strokeHex } as CSSProperties}
          />
          <ChevronDown
            size={13}
            className={cx('transition motion-reduce:transition-none', pop === 'stroke' && 'rotate-180')}
          />
        </button>
        {pop === 'fill' && (
          <Swatches
            label={L.fill}
            anyColor={L.anyColor}
            list={SECTION_FILLS.map((v) => ({ v, hex: v }))}
            value={fill}
            onPick={pick('fill')}
          />
        )}
        {pop === 'stroke' && (
          <Swatches
            label={L.stroke}
            anyColor={L.anyColor}
            ring
            list={STROKE_KEYS.map((k) => ({ v: k, hex: SECTION_STROKE_HEX[k], name: k }))}
            value={stroke}
            onPick={pick('stroke')}
          />
        )}
        <span className="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />
        {onRename && (
          <button type="button" onClick={onRename} className={btn(false)} title={L.rename}>
            <Pencil size={14} /> {L.rename}
          </button>
        )}
        {onTidy && (
          <button type="button" onClick={onTidy} className={btn(false)} title={L.tidyHint}>
            <LayoutGrid size={14} /> {L.tidy}
          </button>
        )}
        <button
          type="button"
          onClick={() => onChange({ brain: !value.brain })}
          className={btn(!!value.brain)}
          aria-pressed={!!value.brain}
          title={value.brain ? L.brainOn : L.brainOff}
        >
          <Brain size={14} /> {L.brain}
        </button>
        <button
          type="button"
          onClick={() => onChange({ locked: !locked })}
          className={btn(!!locked)}
          aria-pressed={!!locked}
          aria-label={locked ? L.unlock : L.lock}
          title={locked ? L.unlockHint : L.lockHint}
        >
          {locked ? <Lock size={14} /> : <Unlock size={14} />}
        </button>
        {(onAskJody || onDelete) && <span className="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />}
        {onAskJody && (
          <button
            type="button"
            onClick={onAskJody}
            className="focus-ring flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-medium text-jody-ink hover:bg-jody-soft"
          >
            <Sparkles size={13} /> {L.ask}
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 hover:bg-paper-3 hover:text-loss"
            aria-label={L.remove}
            title={L.remove}
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </div>
  );
});
