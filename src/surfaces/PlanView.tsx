import { useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cx } from '../internal/cx';
import { STICKY_COLORS, matrixTags, type StickyColorKey } from '../tokens';
import { Input } from '../primitives/Input';
import { Tag } from '../primitives/Tag';

export type PlanQuadrantId = 'later' | 'now' | 'eliminate' | 'delegate';
export type PlanAction = 'done' | 'undo' | 'focus' | 'ask' | 'delegate' | 'block' | 'archive';

/** A card in the inbox or a quadrant. */
export interface PlanCardItem {
  /** Stable id. */
  id: string;
  /** Card text. */
  text: string;
  /** Small label at the top left (You, Jody, or a source). */
  tag?: string;
  /** Status text at the top right. */
  status?: string;
  /** Sticky color key from the kit palette. Defaults to `butter`. */
  color?: StickyColorKey;
  /** Done: struck through and faded, with an Undo action. */
  done?: boolean;
}

/** A task Jody handles without you. */
export interface PlanTask {
  /** Stable id. */
  id: string;
  /** Task title. */
  title: string;
  /** Where it stands. */
  stage: 'working' | 'needs' | 'review' | 'done';
}

export interface PlanViewLabels {
  inbox?: string;
  inboxEmpty?: string;
  importance?: string;
  urgency?: string;
  dragHere?: string;
  dropTo?: (quadrant: string) => string;
  newCard?: string;
  tasksTitle?: string;
  tasksHint?: string;
  tasksEmpty?: string;
  asideEmpty?: string;
  moveHint?: string;
  quadrants?: Partial<Record<PlanQuadrantId, { label: string; hint: string }>>;
}

export interface PlanViewProps {
  /** Cards that are not in a quadrant yet. */
  inbox?: ReadonlyArray<PlanCardItem>;
  /** Cards in each quadrant. */
  quadrants: Partial<Record<PlanQuadrantId, ReadonlyArray<PlanCardItem>>>;
  /** Tasks in the "Jody takes care of it" lane. */
  tasks?: ReadonlyArray<PlanTask>;
  /** Content for the side column (widgets). */
  aside?: ReactNode;
  /** A card was dropped on a quadrant (drag, or Alt+1 to Alt+4 on a focused card). */
  onMove?: (id: string, quadrant: PlanQuadrantId) => void;
  /** A card button was pressed. */
  onAction?: (id: string, action: PlanAction) => void;
  /** The new-card field was submitted. */
  onAddCard?: (text: string) => void;
  /** Shows the new-card field. */
  adding?: boolean;
  /** The new-card field was dismissed (Escape or blur). */
  onCancelAdd?: () => void;
  /** Visible strings. */
  labels?: PlanViewLabels;
  /** Extra classes on the root. */
  className?: string;
}

const ORDER: PlanQuadrantId[] = ['later', 'now', 'eliminate', 'delegate'];
const META: Record<PlanQuadrantId, { label: string; hint: string }> = {
  later: { label: 'Later', hint: 'Important, not urgent' },
  now: { label: 'Do now', hint: 'Important and urgent' },
  eliminate: { label: 'Eliminate', hint: 'Neither' },
  delegate: { label: 'Delegate', hint: 'Urgent, not important' },
};
const TAG_BG: Record<PlanQuadrantId, string> = {
  later: 'var(--inkp)',
  now: matrixTags.now.bg,
  eliminate: matrixTags.eliminate.bg,
  delegate: matrixTags.delegate.bg,
};
const TAG_FG: Record<PlanQuadrantId, string> = {
  later: 'var(--panel)',
  now: matrixTags.now.fg,
  eliminate: matrixTags.eliminate.fg,
  delegate: matrixTags.delegate.fg,
};
const PCT = { working: 45, needs: 70, review: 85, done: 100 } as const;
const STAGE_LABEL = { working: 'Working', needs: 'Needs you', review: 'Ready for you', done: '✓ Done' } as const;

type ActionSpec = [PlanAction, string, boolean?];
function actionsFor(it: PlanCardItem, q: PlanQuadrantId | null): ActionSpec[] {
  if (it.done) return [['undo', 'Undo']];
  const a: ActionSpec[] = [['done', '✓']];
  if (q === 'now' || !q) a.push(['focus', 'Focus', true], ['ask', 'Ask Jody']);
  if (q === 'delegate') a.push(['delegate', 'Ready to delegate?', true]);
  if (q === 'later') a.push(['block', 'Block time'], ['ask', 'Ask Jody']);
  if (q === 'eliminate') a.push(['archive', 'Archive']);
  return a;
}

/** Alt+1 to Alt+4 move a focused card to Later, Do now, Eliminate, Delegate. */
function moveKey(e: KeyboardEvent, id: string, onMove: PlanViewProps['onMove']) {
  if (!e.altKey) return;
  const n = Number(e.code.replace('Digit', ''));
  if (n >= 1 && n <= 4) {
    e.preventDefault();
    onMove?.(id, ORDER[n - 1]!);
  }
}

function startDrag(e: DragEvent, id: string) {
  e.dataTransfer.setData('text/plain', id);
  e.dataTransfer.effectAllowed = 'move';
}

function PlanCard({
  it,
  q,
  i,
  describedBy,
  onAction,
  onMove,
}: {
  it: PlanCardItem;
  q: PlanQuadrantId;
  i: number;
  describedBy: string;
  onAction: PlanViewProps['onAction'];
  onMove: PlanViewProps['onMove'];
}) {
  const c = STICKY_COLORS[it.color ?? 'butter'];
  const dark = c.ink.toLowerCase() === matrixTags.jody.fg.toLowerCase();
  return (
    <article
      data-jk-part="card"
      data-done={it.done ? '' : undefined}
      draggable
      tabIndex={0}
      aria-describedby={describedBy}
      aria-keyshortcuts="Alt+1 Alt+2 Alt+3 Alt+4"
      onDragStart={(e) => startDrag(e, it.id)}
      onKeyDown={(e) => moveKey(e, it.id, onMove)}
      className="group/pc focus-ring relative flex min-h-[124px] cursor-grab flex-col rounded-xl px-3 pb-2.5 pt-6 shadow-[0_2px_4px_rgb(0_0_0/0.05),0_8px_16px_rgb(0_0_0/0.06)] transition-transform duration-200 hover:-translate-y-0.5 hover:!rotate-0"
      style={{
        background: c.bg,
        color: c.ink,
        border: `1px solid ${c.edge}`,
        transform: `rotate(${i % 2 ? 0.8 : -1}deg)`,
      }}
    >
      {it.tag ? (
        <span className="absolute left-2.5 top-[7px] max-w-[60%] truncate text-[8.5px] font-bold uppercase leading-none tracking-[0.07em] opacity-[0.62]">
          {it.tag}
        </span>
      ) : null}
      {it.status ? (
        <span
          className="absolute right-2.5 top-1.5 max-w-[45%] truncate text-[10.5px] font-semibold"
          style={{ color: dark ? matrixTags.status.onDark : matrixTags.status.onLight }}
        >
          {it.status}
        </span>
      ) : null}
      <p
        className={cx(
          'm-0 grid flex-1 place-items-center text-center text-[15px] font-medium leading-snug [text-wrap:balance]',
          it.done && 'line-through opacity-55',
        )}
      >
        {it.text}
      </p>
      <div className="pointer-events-none mt-1.5 flex translate-y-[3px] flex-wrap justify-center gap-1 opacity-0 transition duration-200 group-focus-within/pc:pointer-events-auto group-focus-within/pc:opacity-100 group-hover/pc:pointer-events-auto group-hover/pc:translate-y-0 group-hover/pc:opacity-100 touch:pointer-events-auto touch:opacity-100">
        {actionsFor(it, q).map(([k, label, main]) => (
          <button
            key={k}
            type="button"
            onClick={() => onAction?.(it.id, k)}
            aria-label={k === 'done' ? 'Mark done' : label}
            className={cx(
              'tap focus-ring min-h-[26px] rounded-[7px] px-2 text-[11.5px]',
              main ? 'font-semibold' : 'font-medium',
              dark ? 'bg-white/[0.16] hover:bg-white/30' : 'bg-white/45 hover:bg-white/85',
              main && !dark && '!bg-white/90',
            )}
            style={{ color: dark ? matrixTags.planInk.onDark : matrixTags.planInk.onLight }}
          >
            {k === 'done' ? <Check size={12} strokeWidth={2.6} aria-hidden="true" /> : label}
          </button>
        ))}
      </div>
    </article>
  );
}

function Quadrant({
  q,
  cards,
  labels,
  describedBy,
  onMove,
  onAction,
  emptyText,
  dropText,
}: {
  q: PlanQuadrantId;
  cards: ReadonlyArray<PlanCardItem>;
  labels: { label: string; hint: string };
  describedBy: string;
  onMove: PlanViewProps['onMove'];
  onAction: PlanViewProps['onAction'];
  emptyText: string;
  dropText: string;
}) {
  const [over, setOver] = useState(false);
  return (
    <section
      data-q={q}
      aria-label={labels.label}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onMove?.(e.dataTransfer.getData('text/plain'), q);
      }}
      className="flex min-h-[250px] flex-col rounded-[18px] border-[1.5px] border-dashed transition-colors"
      style={{
        borderColor: over ? TAG_BG[q] : 'var(--pline)',
        background: over
          ? `color-mix(in srgb, ${TAG_BG[q]} 12%, var(--panel))`
          : 'color-mix(in srgb, var(--panel) 45%, transparent)',
      }}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-pline px-3.5 py-3">
        <Tag style={{ background: TAG_BG[q], color: TAG_FG[q] }}>{labels.label}</Tag>
        <span className="text-[13px] text-mute">{labels.hint}</span>
        <em
          aria-label={`${cards.length} cards`}
          className="ml-auto rounded-full border border-pline px-2 text-[12px] not-italic"
        >
          {cards.length}
        </em>
      </header>
      <div className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(150px,1fr))] content-start gap-3 p-3.5">
        {cards.map((it, i) => (
          <PlanCard key={it.id} it={it} q={q} i={i} describedBy={describedBy} onAction={onAction} onMove={onMove} />
        ))}
        {!cards.length ? (
          <p className="col-span-full m-0 py-6 text-center text-[13px] text-mute">{over ? dropText : emptyText}</p>
        ) : null}
      </div>
    </section>
  );
}

/**
 * The legacy Planning view (jody-app `focus/PlanView.jsx`): an inbox bar, the four quadrants as a grid you drag cards
 * between, the "Jody takes care of it" lane and a side column. Cards, tasks and handlers all come from props.
 */
export function PlanView({
  inbox = [],
  quadrants,
  tasks = [],
  aside,
  onMove,
  onAction,
  onAddCard,
  adding,
  onCancelAdd,
  labels,
  className,
}: PlanViewProps) {
  const [draft, setDraft] = useState('');
  const hintId = 'jk-plan-move-hint';
  const q = (id: PlanQuadrantId) => ({ ...META[id], ...labels?.quadrants?.[id] });
  return (
    <main data-jk="plan-view" className={cx('overflow-auto px-4 pb-6 pt-2', className)}>
      <p id={hintId} className="sr-only">
        {labels?.moveHint ??
          'Drag to a quadrant, or press Alt and 1 for Later, 2 for Do now, 3 for Eliminate, 4 for Delegate.'}
      </p>
      <div className="relative mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)_340px] gap-5 max-[1100px]:grid-cols-1">
        <div>
          <section
            aria-label={labels?.inbox ?? 'Inbox'}
            data-jk-part="inbox"
            className="jk-panel mb-3.5 flex flex-wrap items-center gap-2.5 rounded-[14px] px-3 py-2.5 !shadow-none"
            onDragOver={(e) => e.preventDefault()}
          >
            <b className="mr-1 text-[14px]">{labels?.inbox ?? 'Inbox'}</b>
            {inbox.map((it) => (
              <span
                key={it.id}
                role="button"
                tabIndex={0}
                draggable
                aria-describedby={hintId}
                aria-keyshortcuts="Alt+1 Alt+2 Alt+3 Alt+4"
                onDragStart={(e) => startDrag(e, it.id)}
                onKeyDown={(e) => moveKey(e, it.id, onMove)}
                className="focus-ring inline-flex min-h-[34px] cursor-grab items-center gap-2 rounded-full border border-pline bg-panel2 px-3 text-[13px]"
              >
                {it.tag ? <small className="text-[10.5px] font-bold uppercase text-mute">{it.tag}</small> : null}
                {it.text}
              </span>
            ))}
            {adding ? (
              <Input
                autoFocus
                aria-label={labels?.newCard ?? 'New card, then Enter'}
                placeholder={labels?.newCard ?? 'New card, then Enter'}
                value={draft}
                className="w-[220px] !rounded-full"
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => onCancelAdd?.()}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Escape') onCancelAdd?.();
                  if (e.key === 'Enter' && draft.trim()) {
                    onAddCard?.(draft.trim());
                    setDraft('');
                  }
                }}
              />
            ) : null}
            {!inbox.length && !adding ? (
              <span className="text-[13px] text-mute">
                {labels?.inboxEmpty ?? 'Nothing to sort. Type below or press N to add a card.'}
              </span>
            ) : null}
          </section>
          <div className="grid grid-cols-[24px_minmax(0,1fr)] grid-rows-[auto_24px] gap-1.5">
            <div
              aria-hidden="true"
              className="text-center text-[13px] text-mute [transform:rotate(180deg)] [writing-mode:vertical-rl]"
            >
              {labels?.importance ?? 'Importance ↑'}
            </div>
            <div className="grid grid-cols-2 gap-3.5 max-[760px]:grid-cols-1">
              {ORDER.map((id) => (
                <Quadrant
                  key={id}
                  q={id}
                  cards={quadrants[id] ?? []}
                  labels={q(id)}
                  describedBy={hintId}
                  onMove={onMove}
                  onAction={onAction}
                  emptyText={labels?.dragHere ?? 'Drag cards here'}
                  dropText={labels?.dropTo?.(q(id).label) ?? `Drop to move to ${q(id).label}`}
                />
              ))}
            </div>
            <div aria-hidden="true" className="col-start-2 text-center text-[13px] text-mute">
              {labels?.urgency ?? 'Urgency →'}
            </div>
          </div>
          <section
            aria-label={labels?.tasksTitle ?? 'Jody takes care of it'}
            data-jk-part="tasks"
            className="jk-panel mt-3.5 rounded-2xl px-3.5 py-3 !shadow-none"
          >
            <h3 className="m-0 mb-2 flex items-center gap-2 text-[15px]">
              {labels?.tasksTitle ?? 'Jody takes care of it'}{' '}
              <span className="text-[13px] font-normal text-mute">
                · {labels?.tasksHint ?? 'handled without you, logged in History'}
              </span>
            </h3>
            {!tasks.length ? (
              <p className="m-0 py-1 text-[13px] text-mute">
                {labels?.tasksEmpty ?? 'Nothing yet. Press Ask Jody or Ready to delegate on a card.'}
              </p>
            ) : null}
            {tasks.map((t) => (
              <div
                key={t.id}
                className="grid grid-cols-[1fr_160px_auto] items-center gap-3 border-t border-pline py-2 text-[14px] max-[760px]:grid-cols-[1fr_auto]"
              >
                <span className="truncate">{t.title}</span>
                <div
                  role="progressbar"
                  aria-label={t.title}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={PCT[t.stage]}
                  className="h-1.5 overflow-hidden rounded-[3px] bg-panel2 shadow-[inset_0_0_0_1px_var(--pline)] max-[760px]:hidden"
                >
                  <i
                    className="block h-full transition-[width] duration-500"
                    style={{ width: `${PCT[t.stage]}%`, background: t.stage === 'done' ? 'var(--ok)' : 'var(--acc)' }}
                  />
                </div>
                <small className="whitespace-nowrap text-[12.5px] text-mute">{STAGE_LABEL[t.stage]}</small>
              </div>
            ))}
          </section>
        </div>
        <aside data-jk-part="aside" className="flex flex-col gap-3.5">
          {aside ?? (
            <p className="text-[13px] text-mute">
              {labels?.asideEmpty ?? 'Add widgets from the plus button on the Focus board.'}
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}
