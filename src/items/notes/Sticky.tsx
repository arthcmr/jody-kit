import { forwardRef, type HTMLAttributes } from 'react';
import type { ItemApi, Rollup } from '../../board/core/types';
import { foldOps, rollupLabel, stackRollup } from '../../board/core/layout/stack';
import { stickyColor } from '../../tokens/colors';
import { cx } from '../../internal/cx';
import { FoldButton, LinkOut } from './parts';
import { stepsIn } from './noteOps';
import { StickyActions } from './StickyActions';
import {
  stickyActions,
  type StickyActionKey,
  type StickyActionsOptions,
  type StickyQuadrant,
} from './stickyActionList';
import {
  BASE_H,
  bullets,
  paperVars,
  safeHref,
  stickyAutoSize,
  stickyTag,
  textStyle,
  type StickyTagLabels,
} from './stickyText';
import { SubNote, SUB_NOTE_LABELS, type SubNoteLabels } from './SubNote';
import { TextEditor } from './TextEditor';
import type { NoteApiExtras, StickyItem } from './types';
import { useClock } from '../../internal/clock';

/** Words of a sticky, English defaults. */
export interface StickyLabels extends SubNoteLabels {
  /** "1 of 3 done" open, "3 steps · 1 done" folded. */
  rollup(r: Rollup, folded: boolean): string;
  /** Fold button name when open, and when folded ("Show 3 steps"). */
  foldAway: string;
  showSteps(n: number): string;
  foldTitle: string;
  showTitle: string;
  /** Linked files badge title. */
  linkedFiles(n: number): string;
  tag: Partial<StickyTagLabels>;
}
export const STICKY_LABELS: StickyLabels = {
  ...SUB_NOTE_LABELS,
  rollup: rollupLabel,
  foldAway: 'Fold the steps away',
  showSteps: (n) => `Show ${n} steps`,
  foldTitle: 'Fold the steps',
  showTitle: 'Show the steps',
  linkedFiles: (n) => `${n} linked file${n > 1 ? 's' : ''}`,
  tag: {},
};

export interface StickyProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The sticky item. */
  item: StickyItem;
  /** Its ItemApi. Children (sub-notes) come from `api.children`; editing from `api.editing`. */
  api: ItemApi<StickyItem> & NoteApiExtras;
  /** A sticky is being dragged onto this one. Marks the paper with `data-drop` for the host; no ring is drawn (D-95). */
  dropping?: boolean;
  /** Planning quadrant or zone; picks the hover actions. Null on the Focus board. */
  quadrant?: StickyQuadrant;
  /**
   * App handler for hover actions other than done and undo (focus, ask, delegate...). Without it only done / undo
   * show, and the kit handles them (`faded`).
   */
  onAction?(key: StickyActionKey, item: StickyItem): void;
  /** Options of the action list (the `plan.zones` flag). */
  actionOptions?: StickyActionsOptions;
  /** Plan status chip text at the top right ("In focus", "Jody is on it"). */
  status?: string;
  /** Number of files linked to it (paperclip badge). */
  inputs?: number;
  /** The viewer's id: a colleague's sticky on a shared page shows their name. */
  meId?: string;
  /** jody-app flag `cards.stickyDefaults` (default true). */
  stickyDefaults?: boolean;
  labels?: Partial<StickyLabels>;
}

/**
 * A sticky note's content (port of items/Sticky.jsx). A main sticky (paper, author tag, auto-sized text, steps
 * footer) or, for `data.size === 'small'` and for sub-notes (items with a parent), a `SubNote`. The
 * connector line, Add a step and the drop slot are drawn by the board (`StepConnector`, `AddStep`, `DropSlot`).
 */
export const Sticky = forwardRef<HTMLDivElement, StickyProps>(function Sticky(props, ref) {
  const { item, api, labels, stickyDefaults } = props;
  if (item.data.size === 'small' || item.parent) {
    const {
      dropping: _d,
      quadrant: _q,
      onAction: _a,
      actionOptions: _o,
      status: _s,
      inputs: _i,
      meId: _m,
      ...rest
    } = props;
    return <SubNote ref={ref} {...rest} item={item} api={api} stickyDefaults={stickyDefaults} labels={labels} />;
  }
  return <MainSticky ref={ref} {...props} />;
});

const MainSticky = forwardRef<HTMLDivElement, StickyProps>(function MainSticky(
  {
    item,
    api,
    dropping,
    quadrant = null,
    onAction,
    actionOptions,
    status,
    inputs = 0,
    meId,
    stickyDefaults,
    labels,
    className,
    style,
    ...rest
  },
  ref,
) {
  const L = { ...STICKY_LABELS, ...labels };
  const d = item.data;
  const c = stickyColor({ color: d.color, colorSet: d.colorSet, by: item.by }, { stickyDefaults });
  const clock = useClock();
  const fresh = !!item.born && clock() - item.born < 1500;
  const w = item.w || BASE_H;
  const h = item.h || BASE_H;
  const text = d.text || '';
  const ts = textStyle(d, stickyAutoSize(w, h, text.length));
  const tag = stickyTag(item.by, d, { meId, labels: L.tag });
  const href = safeHref(d.href);
  const lines = d.list ? bullets(text) : null;
  const steps = stepsIn(api.children);
  const folded = api.folded || !!item.fold || !!d.fold;
  const r = steps.length ? (api.rollup && api.rollup.total === steps.length ? api.rollup : stackRollup(steps)) : null;
  const editing = api.editing;

  const commit = (t: string) => {
    api.setEditing(false);
    if (!t && !d.text) return api.remove();
    if (t !== text) api.update({ text: t || d.text }, { label: 'Edit text' });
  };

  const acts = stickyActions(d, quadrant, actionOptions).filter(
    (a) => onAction || a.key === 'done' || a.key === 'undo',
  );
  const act = (key: StickyActionKey) => {
    if (key === 'done') api.update({ faded: true }, { label: 'Mark done' });
    else if (key === 'undo') api.update({ faded: false, shy: false }, { label: 'Undo' });
    onAction?.(key, item);
  };

  const justify =
    ts.textAlign === 'left' ? 'justify-start' : ts.textAlign === 'right' ? 'justify-end' : 'justify-center';
  const textOpacity = d.faded ? 0.5 : 1;

  return (
    <div
      ref={ref}
      data-jk="sticky"
      className={cx('relative h-full w-full', className)}
      style={{ ...paperVars(c), ...style }}
      {...rest}
    >
      {/* D-70: folded steps show as a stack of cards behind the task */}
      {r && folded && (
        <>
          <div data-card="sticky-layer" data-layer="back" className="jk-sticky-layer" aria-hidden />
          <div data-card="sticky-layer" data-layer="mid" className="jk-sticky-layer" aria-hidden />
        </>
      )}
      <div
        data-card="sticky"
        data-jk-part="paper"
        data-faded={d.faded ? '' : undefined}
        data-drop={dropping ? '' : undefined}
        className={cx('jk-sticky group/sticky', fresh && 'anim-pop')}
      >
        <>
          {tag && (
            <span
              data-jk-part="tag"
              className="pointer-events-none absolute left-2.5 top-[7px] max-w-[70%] truncate text-[8.5px] font-bold uppercase leading-none tracking-[0.07em] opacity-[0.62]"
            >
              {tag}
            </span>
          )}
          {status && (
            <span
              data-jk-part="status"
              className="pointer-events-none absolute right-2.5 top-[6px] max-w-[52%] truncate text-[10px] font-semibold leading-none"
              style={{ opacity: 0.85 }}
            >
              {status}
            </span>
          )}
          {href && !editing && <LinkOut href={href} label={L.openLink} />}
          {editing ? (
            <TextEditor
              value={text}
              placeholder={L.placeholder}
              aria-label={L.placeholder}
              className="absolute inset-0 h-full w-full px-3 pb-3 leading-snug"
              style={{ color: c.ink, paddingTop: 30, ...ts, textDecoration: 'none' }}
              onCommit={commit}
            />
          ) : (
            <div
              data-jk-part="body"
              data-pad="x y"
              className={cx('flex h-full w-full items-center px-3 pt-5', r ? 'pb-6' : 'pb-2.5', justify)}
            >
              {lines ? (
                <ul className="m-0 line-clamp-4 list-disc pl-4 leading-snug" style={{ ...ts, opacity: textOpacity }}>
                  {lines.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              ) : (
                <span
                  data-jk-part="text"
                  className="line-clamp-4 whitespace-pre-line leading-snug [text-wrap:balance]"
                  style={{ ...ts, opacity: textOpacity }}
                >
                  {text}
                </span>
              )}
            </div>
          )}
          {inputs > 0 && !href && (
            <span
              data-jk-part="inputs"
              className="pointer-events-none absolute right-2.5 top-[5px] flex items-center gap-0.5 text-[10px] font-semibold leading-none opacity-70"
              title={L.linkedFiles(inputs)}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-[11px] w-[11px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="m21.4 11-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2L10.3 17a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8" />
              </svg>
              {inputs}
            </span>
          )}
          {/* D-70: how far along its steps are, and the fold switch */}
          {r && !editing && (
            <div data-jk-part="steps" className="absolute inset-x-2.5 bottom-[7px] flex items-center gap-2">
              <span className="text-[10.5px] font-semibold leading-none opacity-80">{L.rollup(r, folded)}</span>
              <span
                className="jk-sticky-track h-[4px] flex-1 overflow-hidden rounded-full"
                role="progressbar"
                aria-label={L.rollup(r, false)}
                aria-valuemin={0}
                aria-valuemax={r.total}
                aria-valuenow={r.done}
              >
                <span
                  className="jk-sticky-fill block h-full rounded-full"
                  style={{ width: `${(r.done / Math.max(1, r.total)) * 100}%` }}
                />
              </span>
              <FoldButton
                folded={folded}
                label={folded ? L.showSteps(r.total) : L.foldAway}
                title={folded ? L.showTitle : L.foldTitle}
                onToggle={() => api.apply(foldOps(item, !folded, steps), folded ? 'Show steps' : 'Fold steps')}
              />
            </div>
          )}
          {!editing && !r && text.trim() && <StickyActions actions={acts} onAction={act} />}
        </>
      </div>
    </div>
  );
});
