import { forwardRef, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpLeft,
  Bold,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Link2,
  List,
  Plus,
  Sparkles,
  Strikethrough,
  Trash2,
  X,
} from 'lucide-react';
import { STICKY_COLORS, STICKY_ORDER, colorOf } from '../../tokens/colors';
import { cx } from '../../internal/cx';
import { useMergedRefs } from '../../internal/mergeRefs';
import { FONTS, FS_MAX, FS_MIN, SIZES, fontCss, safeHref, sizeName } from './stickyText';
import type { StickyAlign, StickyData, StickyFormat } from './types';

/** Words of the sticky bar, English defaults. */
export interface StickyBarLabels {
  bar: string;
  color: string;
  font: string;
  size: string;
  auto: string;
  sizeField: string;
  sizeFieldName: string;
  bold: string;
  strike: string;
  link: string;
  linkPlaceholder: string;
  save: string;
  removeLink: string;
  bullets: string;
  bulletsTitle: string;
  align: string;
  left: string;
  center: string;
  right: string;
  cardSize: string;
  main: string;
  small: string;
  mainTitle: string;
  smallTitle: string;
  smallOff: string;
  step: string;
  stepTitle: string;
  breakdown: string;
  breakdownTitle: string;
  takeOut: string;
  takeOutTitle: string;
  handToJody: string;
  keepVisible: string;
  keepVisibleTitle: string;
  hide: string;
  unhide: string;
  askJody: string;
  askJodyTitle: string;
  delete: string;
  deleteWithSteps: string;
}
export const STICKY_BAR_LABELS: StickyBarLabels = {
  bar: 'Sticky',
  color: 'Colour',
  font: 'Font',
  size: 'Text size',
  auto: 'Auto',
  sizeField: 'Size',
  sizeFieldName: 'Text size in pixels',
  bold: 'Bold',
  strike: 'Strikethrough',
  link: 'Link',
  linkPlaceholder: 'Paste a link',
  save: 'Save',
  removeLink: 'Remove the link',
  bullets: 'Bullets',
  bulletsTitle: 'Bullets (one per line)',
  align: 'Alignment',
  left: 'Left',
  center: 'Centre',
  right: 'Right',
  cardSize: 'Card size',
  main: 'Main',
  small: 'Small',
  mainTitle: 'Main size',
  smallTitle: 'Small size',
  smallOff: 'A task with steps stays Main',
  step: 'Step',
  stepTitle: 'Add a step under it',
  breakdown: 'Break it down',
  breakdownTitle: 'Jody breaks it into steps',
  takeOut: 'Take out',
  takeOutTitle: 'Take it out of its task',
  handToJody: 'Hand to Jody',
  keepVisible: 'Keep visible',
  keepVisibleTitle: 'Keep at full strength while focusing',
  hide: 'Hide',
  unhide: 'Unhide',
  askJody: 'Ask Jody',
  askJodyTitle: 'Ask Jody about it',
  delete: 'Delete',
  deleteWithSteps: 'Delete it and its steps',
};

/** A menu of the bar. */
export type StickyBarMenu = 'color' | 'font' | 'size' | 'link' | 'align';

export interface StickyBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** The sticky's format state. */
  value: StickyFormat;
  /** Called with the fields to write (color also sets `colorSet`). */
  onChange(patch: Partial<StickyData>): void;
  /** 'step' for a sub-note: no card size, Take out instead of the step buttons. */
  kind?: 'main' | 'step';
  /** It has steps: Small is disabled and Delete removes them too. */
  hasSteps?: boolean;
  /** It can hold steps: shows + Step and (with `onBreakdown`) Break it down. */
  canHoldSteps?: boolean;
  /** Main or Small. */
  onSize?(size: 'main' | 'small'): void;
  onAddStep?(): void;
  /** Jody's breakdown. Hidden when absent. */
  onBreakdown?(): void;
  /** A step leaves its task. */
  onTakeOut?(): void;
  /** Focus mode: hand the task to Jody. */
  onHandToJody?(): void;
  /** Focus mode: the autonomy cycler. */
  autonomy?: { label: string; hint?: string; onCycle(): void };
  /** Focus mode: keep visible. */
  pinned?: boolean;
  onTogglePinned?(): void;
  /** Focus mode: Ask Jody about it. */
  onAskJody?(): void;
  /** Hidden ("shy") state and its switch. */
  hidden?: boolean;
  onToggleHidden?(): void;
  onDelete?(): void;
  /** Color control slot (a later pass passes the forms ColorPicker). Default: a row of the 10 sticky swatches. */
  colorControl?: ReactNode | ((api: { value: string; pick(color: string): void; close(): void }) => ReactNode);
  /** Extra controls at the end, before Delete. */
  more?: ReactNode;
  /** Menu open at first (stories). */
  defaultMenu?: StickyBarMenu | null;
  labels?: Partial<StickyBarLabels>;
}

const ib = (on: boolean) =>
  cx(
    'focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-lg',
    on
      ? 'bg-[color:var(--panel2)] text-ink shadow-[inset_0_0_0_1px_var(--pline)]'
      : 'text-ink-2 hover:bg-paper-3 hover:text-ink',
  );
const Sep = () => <span data-jk-part="sep" aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line" />;
const POP =
  'anim-fade-down absolute left-0 top-[calc(100%+8px)] z-20 rounded-xl border border-line bg-paper p-1.5 shadow-pop';

/** The default color control: the 10 sticky colors in picker order (ColorGrid without the custom swatch). */
function SwatchRow({ value, pick, label }: { value: string; pick(c: string): void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-2.5">
      {STICKY_ORDER.map((k) => {
        const c = STICKY_COLORS[k];
        const on = value === k;
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={c.name}
            title={c.name}
            onClick={() => pick(k)}
            className={cx(
              'focus-ring h-7 w-7 rounded-full transition hover:scale-110',
              on && 'ring-2 ring-[color:var(--acc)] ring-offset-2 ring-offset-paper',
            )}
            style={{ background: c.bg, boxShadow: `inset 0 0 0 1px ${c.edge}` }}
          />
        );
      })}
    </div>
  );
}

/**
 * The bar over a selected sticky, like FigJam's text bar (port of overlays/StickyBar.jsx): color, font, size (with a
 * number field), bold, strikethrough, link, bullets, alignment, Main / Small, steps, then the focus-mode extras, hide
 * and delete. Presentational: `value` + `onChange(patch)` + action callbacks; the board positions it above the card.
 */
export const StickyBar = forwardRef<HTMLDivElement, StickyBarProps>(function StickyBar(
  {
    value: v,
    onChange,
    kind = 'main',
    hasSteps,
    canHoldSteps,
    onSize,
    onAddStep,
    onBreakdown,
    onTakeOut,
    onHandToJody,
    autonomy,
    pinned,
    onTogglePinned,
    onAskJody,
    hidden,
    onToggleHidden,
    onDelete,
    colorControl,
    more,
    defaultMenu = null,
    labels,
    className,
    onPointerDown,
    ...rest
  },
  fwd,
) {
  const L = { ...STICKY_BAR_LABELS, ...labels };
  const [open, setOpen] = useState<StickyBarMenu | null>(defaultMenu);
  const [link, setLink] = useState(v.href || '');
  const bar = useRef<HTMLDivElement>(null);
  const ref = useMergedRefs(bar, fwd);
  useEffect(() => setLink(v.href || ''), [v.href, open]);
  // a click outside the bar closes its menus; so does Escape
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !bar.current?.contains(e.target as Node) && setOpen(null);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('pointerdown', off, true);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', off, true);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
  const menu = (k: StickyBarMenu) => setOpen((o) => (o === k ? null : k));
  const set = (p: Partial<StickyData>) => onChange(p);
  const step = kind === 'step';
  const paper = colorOf(v.color) ?? STICKY_COLORS.butter;
  const pick = (color: string) => set({ color, colorSet: true });
  const Align = v.align === 'left' ? AlignLeft : v.align === 'right' ? AlignRight : AlignCenter;
  const trig = (k: StickyBarMenu) => (open === k ? 'bg-paper-3' : 'hover:bg-paper-3');

  return (
    <div
      ref={ref}
      data-jk="sticky-bar"
      role="toolbar"
      aria-label={L.bar}
      onPointerDown={(e) => {
        e.stopPropagation();
        onPointerDown?.(e);
      }}
      className={cx(
        'anim-fade-up relative flex items-center gap-0.5 whitespace-nowrap rounded-[14px] border border-line bg-paper p-1 text-ink shadow-pop',
        className,
      )}
      {...rest}
    >
      {/* colour */}
      <span className="relative">
        <button
          type="button"
          onClick={() => menu('color')}
          className={cx('focus-ring flex h-8 items-center gap-1 rounded-lg px-1.5', trig('color'))}
          aria-label={L.color}
          aria-expanded={open === 'color'}
          title={L.color}
        >
          <span
            className="h-[22px] w-[22px] rounded-full"
            style={{ background: paper.bg, boxShadow: `inset 0 0 0 1.5px ${paper.edge}` }}
          />
          <ChevronDown size={13} className="text-ink-3" aria-hidden />
        </button>
        {open === 'color' && (
          <div data-jk-part="color-menu" className={cx(POP, '!p-3')}>
            {typeof colorControl === 'function'
              ? colorControl({ value: v.color, pick, close: () => setOpen(null) })
              : (colorControl ?? <SwatchRow value={v.color} pick={(c) => (pick(c), setOpen(null))} label={L.color} />)}
          </div>
        )}
      </span>
      <Sep />
      {/* font */}
      <span className="relative">
        <button
          type="button"
          onClick={() => menu('font')}
          className={cx('focus-ring flex h-8 items-center gap-1 rounded-lg px-2', trig('font'))}
          aria-label={L.font}
          aria-expanded={open === 'font'}
          title={L.font}
        >
          <span className="text-[16px] leading-none" style={{ fontFamily: fontCss(v.font) }}>
            Aa
          </span>
          <ChevronDown size={13} className="text-ink-3" aria-hidden />
        </button>
        {open === 'font' && (
          <div data-jk-part="font-menu" className={cx(POP, 'w-[180px]')} role="menu" aria-label={L.font}>
            {FONTS.map((f) => (
              <button
                key={f.v}
                type="button"
                role="menuitemradio"
                aria-checked={v.font === f.v}
                onClick={() => (set({ font: f.v === 'sans' ? null : f.v }), setOpen(null))}
                className="focus-ring flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[15px] hover:bg-paper-3"
              >
                <span className="w-4">{v.font === f.v && <Check size={14} aria-hidden />}</span>
                <span style={{ fontFamily: f.css }}>{f.name}</span>
              </button>
            ))}
          </div>
        )}
      </span>
      {/* size */}
      <span className="relative">
        <button
          type="button"
          onClick={() => menu('size')}
          className={cx(
            'focus-ring flex h-8 min-w-[84px] items-center justify-between gap-1.5 rounded-lg px-2.5 text-[13px]',
            trig('size'),
          )}
          aria-label={`${L.size}: ${sizeName(v.fs, L.auto)}`}
          aria-expanded={open === 'size'}
          title={L.size}
        >
          {sizeName(v.fs, L.auto)}
          <ChevronDown size={13} className="text-ink-3" aria-hidden />
        </button>
        {open === 'size' && (
          <div data-jk-part="size-menu" className={cx(POP, 'w-[200px]')}>
            <div role="menu" aria-label={L.size}>
              {[{ v: null as number | null, name: L.auto }, ...SIZES].map((z) => (
                <button
                  key={z.name}
                  type="button"
                  role="menuitemradio"
                  aria-checked={(v.fs || null) === z.v}
                  onClick={() => (set({ fs: z.v }), setOpen(null))}
                  className="focus-ring flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-paper-3"
                  style={{ fontSize: z.v ? Math.min(z.v, 26) : 14 }}
                >
                  <span className="w-4 text-[14px]">{(v.fs || null) === z.v && <Check size={14} aria-hidden />}</span>
                  {z.name}
                </button>
              ))}
            </div>
            <div className="my-1 h-px bg-line" />
            <label className="flex items-center gap-2 px-2 pb-1 text-[12.5px] text-ink-3">
              {L.sizeField}
              <input
                type="number"
                min={FS_MIN}
                max={FS_MAX}
                defaultValue={v.fs || ''}
                placeholder={L.auto}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    const n = Math.round(Number(e.currentTarget.value));
                    set({ fs: n >= FS_MIN && n <= FS_MAX ? n : null });
                    setOpen(null);
                  }
                }}
                className="h-8 min-w-0 flex-1 rounded-lg bg-[color:var(--panel2)] px-2 text-[13px] text-ink outline-none"
                aria-label={L.sizeFieldName}
              />
            </label>
          </div>
        )}
      </span>
      <Sep />
      <button
        type="button"
        onClick={() => set({ bold: !v.bold })}
        className={ib(v.bold)}
        aria-label={L.bold}
        aria-pressed={v.bold}
        title={L.bold}
      >
        <Bold size={16} strokeWidth={2.4} aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => set({ strike: !v.strike })}
        className={ib(v.strike)}
        aria-label={L.strike}
        aria-pressed={v.strike}
        title={L.strike}
      >
        <Strikethrough size={16} aria-hidden />
      </button>
      <span className="relative">
        <button
          type="button"
          onClick={() => menu('link')}
          className={ib(!!v.href || open === 'link')}
          aria-label={L.link}
          aria-expanded={open === 'link'}
          title={v.href ? safeHref(v.href) : L.link}
        >
          <Link2 size={16} aria-hidden />
        </button>
        {open === 'link' && (
          <form
            data-jk-part="link-form"
            className={cx(POP, 'flex w-[300px] items-center gap-1.5 !p-2')}
            onSubmit={(e) => {
              e.preventDefault();
              set({ href: safeHref(link) || null });
              setOpen(null);
            }}
          >
            <input
              autoFocus
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder={L.linkPlaceholder}
              aria-label={L.link}
              className="h-8 min-w-0 flex-1 rounded-lg bg-[color:var(--panel2)] px-2.5 text-[13px] outline-none"
            />
            <button
              type="submit"
              className="focus-ring h-8 rounded-lg bg-ink px-3 text-[12.5px] font-semibold text-paper"
            >
              {L.save}
            </button>
            {v.href && (
              <button
                type="button"
                onClick={() => (set({ href: null }), setOpen(null))}
                className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-ink-3 hover:bg-paper-3 hover:text-ink"
                aria-label={L.removeLink}
                title={L.removeLink}
              >
                <X size={14} aria-hidden />
              </button>
            )}
          </form>
        )}
      </span>
      <button
        type="button"
        onClick={() => set({ list: !v.list })}
        className={ib(v.list)}
        aria-label={L.bullets}
        aria-pressed={v.list}
        title={L.bulletsTitle}
      >
        <List size={16} aria-hidden />
      </button>
      <Sep />
      {/* alignment */}
      <span className="relative">
        <button
          type="button"
          onClick={() => menu('align')}
          className={cx(
            'focus-ring flex h-8 items-center gap-1 rounded-lg px-1.5 text-ink-2',
            open === 'align' ? 'bg-paper-3' : 'hover:bg-paper-3 hover:text-ink',
          )}
          aria-label={L.align}
          aria-expanded={open === 'align'}
          title={L.align}
        >
          <Align size={16} aria-hidden />
          <ChevronDown size={13} className="text-ink-3" aria-hidden />
        </button>
        {open === 'align' && (
          <div data-jk-part="align-menu" className={cx(POP, 'flex gap-0.5')} role="menu" aria-label={L.align}>
            {(
              [
                ['left', AlignLeft, L.left],
                ['center', AlignCenter, L.center],
                ['right', AlignRight, L.right],
              ] as const
            ).map(([a, Icon, name]) => (
              <button
                key={a}
                type="button"
                role="menuitemradio"
                aria-checked={v.align === a}
                onClick={() => (set({ align: a as StickyAlign }), setOpen(null))}
                className={ib(v.align === a)}
                aria-label={name}
                title={name}
              >
                <Icon size={16} aria-hidden />
              </button>
            ))}
          </div>
        )}
      </span>
      <Sep />
      {/* card size: two fixed sizes */}
      {!step && (
        <div
          className="flex h-8 items-center rounded-lg bg-[color:var(--panel2)] p-0.5 text-[12.5px]"
          role="radiogroup"
          aria-label={L.cardSize}
        >
          {(
            [
              ['main', L.main, L.mainTitle],
              ['small', L.small, L.smallTitle],
            ] as const
          ).map(([s, name, title]) => {
            const on = v.size === s;
            const off = s === 'small' && !!hasSteps;
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={off}
                onClick={() => onSize?.(s)}
                title={off ? L.smallOff : title}
                className={cx(
                  'focus-ring h-7 rounded-md px-2.5 font-medium disabled:opacity-40',
                  on ? 'bg-paper text-ink shadow-sm' : 'text-ink-3 hover:text-ink',
                )}
              >
                {name}
              </button>
            );
          })}
        </div>
      )}
      {/* steps */}
      {canHoldSteps && !step && (
        <>
          {onAddStep && (
            <button
              type="button"
              onClick={onAddStep}
              className="focus-ring flex h-8 items-center gap-1 rounded-lg px-2 text-[12.5px] font-medium text-ink-2 hover:bg-paper-3 hover:text-ink"
              title={L.stepTitle}
            >
              <Plus size={14} aria-hidden /> {L.step}
            </button>
          )}
          {onBreakdown && (
            <button
              type="button"
              onClick={onBreakdown}
              className="focus-ring flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-semibold text-[color:var(--acc-ink)] hover:bg-jody-soft"
              title={L.breakdownTitle}
            >
              <Sparkles size={14} aria-hidden /> {L.breakdown}
            </button>
          )}
        </>
      )}
      {step && onTakeOut && (
        <button
          type="button"
          onClick={onTakeOut}
          className="focus-ring flex h-8 items-center gap-1 rounded-lg px-2 text-[12.5px] font-medium text-ink-2 hover:bg-paper-3 hover:text-ink"
          title={L.takeOutTitle}
        >
          <ArrowUpLeft size={14} aria-hidden /> {L.takeOut}
        </button>
      )}
      {(onHandToJody || autonomy) && !step && (
        <>
          <Sep />
          {onHandToJody && (
            <button
              type="button"
              onClick={onHandToJody}
              className="focus-ring flex h-8 items-center rounded-lg bg-jody px-2.5 text-[12px] font-semibold text-white hover:bg-jody-ink"
            >
              {L.handToJody}
            </button>
          )}
          {autonomy && (
            <button
              type="button"
              onClick={autonomy.onCycle}
              className="focus-ring flex h-8 items-center rounded-lg px-2 text-[12px] font-medium text-ink-2 hover:bg-paper-3"
              title={autonomy.hint}
            >
              {autonomy.label}
            </button>
          )}
        </>
      )}
      {(onTogglePinned || onToggleHidden || onAskJody || onDelete || more) && <Sep />}
      {onTogglePinned && (
        <button
          type="button"
          onClick={onTogglePinned}
          className={ib(!!pinned)}
          aria-label={L.keepVisible}
          aria-pressed={!!pinned}
          title={L.keepVisibleTitle}
        >
          <Eye size={15} aria-hidden />
        </button>
      )}
      {onToggleHidden && (
        <button
          type="button"
          onClick={onToggleHidden}
          className={ib(!!hidden)}
          aria-label={hidden ? L.unhide : L.hide}
          aria-pressed={!!hidden}
          title={hidden ? L.unhide : L.hide}
        >
          <EyeOff size={15} aria-hidden />
        </button>
      )}
      {onAskJody && (
        <button
          type="button"
          onClick={onAskJody}
          className="focus-ring flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-jody-ink hover:bg-jody-soft"
          title={L.askJodyTitle}
        >
          <Sparkles size={13} aria-hidden /> {L.askJody}
        </button>
      )}
      {more}
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-ink-3 hover:bg-paper-3 hover:text-loss"
          aria-label={hasSteps ? L.deleteWithSteps : L.delete}
          title={hasSteps ? L.deleteWithSteps : L.delete}
        >
          <Trash2 size={15} aria-hidden />
        </button>
      )}
    </div>
  );
});
