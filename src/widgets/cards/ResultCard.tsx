import { forwardRef, useState, type FormEvent, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx';
import { Button } from '../../primitives/Button';
import { Chip } from '../../primitives/Chip';
import { Skeleton } from '../../primitives/Skeleton';
import { fmtTime } from '../../primitives/time';
import { JodyIcon } from '../../icons/brand';
import { IconSlackMark } from '../../icons/connectors';

// ---------------------------------------------------------------------------------------------- data

/** Kinds of Jody's task results. */
export type ResultKind = 'email' | 'delegate' | 'options' | 'plan' | 'schedule' | 'summary' | 'answer';
/** Where a result is. `countdown` looks like `ready`: the send row is the host's `footer`. */
export type ResultState = 'loading' | 'question' | 'ready' | 'countdown' | 'done';

export interface EmailDraft {
  /** Tone, for example "Warm, short". Only the part before the first comma labels the tab. */
  tone: string;
  subject: string;
  body: string;
}
export interface EmailData {
  drafts: EmailDraft[];
  /** Index of the draft shown. */
  pick: number;
  who: { name: string; email: string };
}
export interface TeamMember {
  name: string;
  role: string;
  slack: string;
}
export interface DelegateData {
  text: string;
  verdict: string;
  reasons: string[];
  outcome: string;
  deadlines: string[];
  deadline: string;
  owner?: TeamMember;
  /** People to pick from (the first four show). */
  team: TeamMember[];
  sendAs: 'me' | 'jody';
}
export interface OptionsData {
  text: string;
  options: string[];
}
export interface PlanStep {
  id: string;
  text: string;
  done: boolean;
  /** Jody does this step. */
  jody?: boolean;
}
export interface PlanData {
  text: string;
  steps: PlanStep[];
  /** Id of the step in progress. */
  now?: string;
  stuck?: { q: string; chips: string[] };
}
export interface ScheduleData {
  text: string;
  who?: { name: string };
  /** Block time for yourself instead of meeting someone. */
  self?: boolean;
  slots: { at: string | number; label: string }[];
  /** Index of the chosen slot. */
  pick?: number | null;
}
export interface SummaryData {
  text: string;
  lines: string[];
}
export interface AnswerData {
  text: string;
  answer?: string;
  streaming?: boolean;
  error?: string;
}
/** A question Jody asks while she works. */
export interface QuestionData {
  question: string;
  chips?: string[];
  /** `who` swaps the placeholder to "Their name"; `context` titles the card "A quick question". */
  q?: 'who' | 'context' | string;
}

/** Data per kind. */
export type ResultData =
  EmailData | DelegateData | OptionsData | PlanData | ScheduleData | SummaryData | AnswerData | QuestionData;

/** What a result card can ask its host to do. Every callback is optional. */
export interface ResultActions {
  dismiss?: () => void;
  pickDraft?: (index: number) => void;
  editDraft?: (field: 'subject' | 'body', value: string) => void;
  moreLike?: (index: number) => void;
  choose?: (index: number) => void;
  toggleStep?: (id: string) => void;
  doJodySteps?: () => void;
  startNext?: () => void;
  stuck?: () => void;
  unstick?: (answer: string) => void;
  setField?: (patch: Partial<Pick<DelegateData, 'outcome' | 'deadline' | 'owner'>>) => void;
  setSendAs?: (who: 'me' | 'jody') => void;
  jodyDoes?: () => void;
  saveAsNote?: () => void;
  complete?: (summary: string) => void;
  optionsInstead?: () => void;
  answer?: (text: string) => void;
}

export interface ResultCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** What kind of result. Unknown kinds draw as `options`. */
  kind: ResultKind;
  /** Where it is. Defaults to `ready`. */
  state?: ResultState;
  /** The content for the kind (and for `question`). */
  data?: ResultData;
  /** `done`: what was done, one line. */
  summary?: string;
  /** `done`: when, epoch ms. */
  updated?: number;
  /** Zone for the `done` time. Defaults to the browser zone. */
  timeZone?: string;
  /** What the card can ask the host to do. */
  actions?: ResultActions;
  /** The send or approval row (email, delegate, schedule after a pick). The host's chat unit builds it. */
  footer?: ReactNode;
}

const KIND_TITLE: Record<string, string> = {
  email: 'Email',
  delegate: 'Delegate',
  options: 'Four options',
  answer: 'Answer',
  plan: 'Path to',
  schedule: 'Schedule',
  summary: 'Summary',
};

// ---------------------------------------------------------------------------------------------- parts

const JD_BTN = '!h-[38px] !rounded-[10px] !px-4 !text-[14px] !font-semibold';
const FIELD = 'grid grid-cols-[72px_1fr] items-center gap-2.5';
const LABEL = 'text-[12.5px] text-[color:var(--mute)]';

function Head({
  title,
  to,
  ok,
  onDismiss,
}: {
  title: ReactNode;
  to?: ReactNode;
  ok?: boolean;
  onDismiss?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5" data-jk-part="head">
      <JodyIcon size={24} />
      <b className="min-w-0 flex-1 truncate text-[16px]">{title}</b>
      {to && (
        <span
          className={cx(
            'whitespace-nowrap text-[12.5px]',
            ok ? 'font-semibold text-[color:var(--ok)]' : 'text-[color:var(--mute)]',
          )}
        >
          {to}
        </span>
      )}
      {onDismiss && (
        <button
          type="button"
          data-nodrag
          onClick={onDismiss}
          className="jk-task-hover focus-ring grid h-7 w-7 place-items-center rounded-md text-[16px] text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink"
          aria-label="Dismiss task"
          title="Dismiss the task"
        >
          ×
        </button>
      )}
    </div>
  );
}

function SkeletonBlock() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <div className="grid grid-cols-4 gap-2.5">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} shape="block" height={84} className="rounded-[10px]" />
        ))}
      </div>
      <Skeleton shape="block" height={12} width="60%" className="rounded-md" />
    </div>
  );
}

/** Jody's question in her blue bubble, with answers to tap and a box for your own words. */
function Question({
  q,
  chips = [],
  onPick,
  placeholder = 'Tell Jody more…',
}: {
  q: string;
  chips?: string[];
  onPick?: (answer: string) => void;
  placeholder?: string;
}) {
  const [v, setV] = useState('');
  const go = (e: FormEvent) => {
    e.preventDefault();
    if (!v.trim()) return;
    onPick?.(v.trim());
    setV('');
  };
  return (
    <div className="flex flex-col gap-2.5" data-jk-part="question">
      <div className="jk-task-bubble">{q}</div>
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <Chip key={c} data-nodrag onClick={() => onPick?.(c)}>
              {c}
            </Chip>
          ))}
        </div>
      )}
      <form
        data-nodrag
        onSubmit={go}
        className="flex items-center gap-2 rounded-[12px] border border-[color:var(--pline)] bg-[color:var(--panel)] py-1 pl-3 pr-1 focus-within:border-[color:color-mix(in_srgb,var(--acc)_50%,var(--pline))]"
      >
        <input
          data-typing
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder={placeholder}
          aria-label="Your answer"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[14px] outline-none placeholder:text-[color:var(--mute)]"
        />
        <Button type="submit" variant="ink" disabled={!v.trim()} className="!h-8 !rounded-[10px] !px-3 !text-[13px]">
          Send
        </Button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- kinds

function EmailBody({
  d,
  a,
  footer,
  dismiss,
}: {
  d: EmailData;
  a: ResultActions;
  footer?: ReactNode;
  dismiss?: () => void;
}) {
  const draft = d.drafts[d.pick] ?? d.drafts[0];
  return (
    <div className="jk-task" data-layout="col" data-kind="email">
      <Head title={`Email to ${d.who.name}`} to={`To ${d.who.email}`} onDismiss={dismiss} />
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Drafts">
          {d.drafts.map((x, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              data-nodrag
              aria-selected={i === d.pick}
              onClick={() => a.pickDraft?.(i)}
              className={cx(
                'focus-ring min-h-[32px] rounded-[8px] border px-3 text-[13px] font-medium',
                i === d.pick
                  ? 'border-[color:var(--acc)] bg-[color:var(--acc-soft)] text-ink'
                  : 'border-[color:var(--pline)] bg-[color:var(--panel2)] text-[color:var(--mute)]',
              )}
            >
              {x.tone.split(',')[0]}
            </button>
          ))}
        </div>
        <button
          type="button"
          data-nodrag
          onClick={() => a.moreLike?.(d.pick)}
          className="jk-mini jk-task-hover focus-ring ml-auto"
        >
          4 more like this
        </button>
      </div>
      {draft && (
        <>
          <label className="flex items-center gap-2.5 border-b border-[color:var(--pline)] pb-2">
            <span className={cx('w-14 flex-none', LABEL)}>Subject</span>
            <input
              value={draft.subject}
              onChange={(e) => a.editDraft?.('subject', e.target.value)}
              className="flex-1 border-0 bg-transparent py-1 text-[15px] font-semibold outline-none"
            />
          </label>
          <textarea
            value={draft.body}
            onChange={(e) => a.editDraft?.('body', e.target.value)}
            rows={7}
            data-scroll
            className="w-full resize-y rounded-[10px] border border-[color:var(--pline)] bg-[color:var(--panel2)] px-3 py-2.5 text-[14.5px] leading-normal outline-none"
            aria-label="Body"
          />
        </>
      )}
      {footer}
    </div>
  );
}

function DelegateBody({
  d,
  a,
  footer,
  dismiss,
}: {
  d: DelegateData;
  a: ResultActions;
  footer?: ReactNode;
  dismiss?: () => void;
}) {
  const bot = d.sendAs === 'jody';
  return (
    <div className="jk-task" data-layout="col" data-kind="delegate">
      <Head title={`Delegate: ${d.text}`} to="Ready to delegate" ok onDismiss={dismiss} />
      <div className="flex flex-wrap items-center gap-2.5 rounded-[10px] bg-[color:var(--acc-soft)] px-3 py-2.5 text-[13.5px]">
        <p className="m-0 flex-[1_1_220px]">
          <b>Jody&apos;s check:</b> {d.verdict.toLowerCase()}. {d.reasons[0]}.
        </p>
        <button type="button" data-nodrag className="jk-mini focus-ring" onClick={a.jodyDoes}>
          Let Jody do it
        </button>
      </div>
      <div className={FIELD}>
        <span className={LABEL}>Outcome</span>
        <input
          value={d.outcome}
          onChange={(e) => a.setField?.({ outcome: e.target.value })}
          aria-label="Outcome"
          className="border-0 bg-transparent text-[13.5px] font-medium text-[color:var(--ok)] outline-none"
        />
      </div>
      <div className={FIELD}>
        <span className={LABEL}>Deadline</span>
        <div className="flex flex-wrap gap-2">
          {d.deadlines.map((x) => (
            <Chip key={x} data-nodrag selected={d.deadline === x} onClick={() => a.setField?.({ deadline: x })}>
              {x}
            </Chip>
          ))}
        </div>
      </div>
      <div className={FIELD}>
        <span className={LABEL}>Who</span>
        <div className="flex flex-wrap gap-2">
          {d.team.slice(0, 4).map((p, i) => (
            <Chip
              key={p.name}
              data-nodrag
              selected={d.owner?.name === p.name}
              onClick={() => a.setField?.({ owner: p })}
            >
              {p.name}{' '}
              <small>
                {p.role}
                {i === 0 && d.owner?.name === p.name ? ' · suggested' : ''}
              </small>
            </Chip>
          ))}
        </div>
      </div>
      <div className={FIELD}>
        <span className={LABEL}>Send as</span>
        <div className="flex flex-wrap gap-2">
          <Chip data-nodrag selected={!bot} onClick={() => a.setSendAs?.('me')}>
            Me <small>your account</small>
          </Chip>
          <Chip
            data-nodrag
            selected={bot}
            onClick={() => a.setSendAs?.('jody')}
            icon={<JodyIcon size={18} onDark={bot} />}
          >
            Jody bot <small>Slack app</small>
          </Chip>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className={cx('flex items-center gap-1.5', LABEL)}>
          <IconSlackMark size={14} /> Slack message to {d.owner?.slack} ·{' '}
          {bot ? 'posted by Jody bot' : 'from your account'}
        </span>
        <div className="rounded-[10px] border border-[color:var(--pline)] bg-[color:var(--panel2)] px-3 py-2.5 text-[14px] leading-normal">
          <p className="m-0 whitespace-pre-wrap">{`Hey ${d.owner?.name}, could you take this one? ${d.text}\nOutcome: ${d.outcome}\nBy: ${d.deadline}`}</p>
          {!bot && <p className="m-0 mt-1 text-[13px] italic text-[color:var(--mute)]">Sent from Jody</p>}
        </div>
      </div>
      {bot ? (
        <p className="m-0 -mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-[color:var(--mute)]">
          <JodyIcon size={16} /> <b className="text-ink">Jody</b>
          <span className="rounded-[4px] border border-[color:var(--pline)] bg-[color:var(--panel2)] px-1 text-[10px] font-bold">
            APP
          </span>{' '}
          posts this on your behalf, so {d.owner?.name} can reply to Jody directly.
        </p>
      ) : (
        <p className="m-0 -mt-1 text-[13px] text-[color:var(--mute)]">
          Added at the end: <em className="text-ink">Sent from Jody</em>
        </p>
      )}
      {footer}
    </div>
  );
}

function OptionsBody({ d, a, dismiss }: { d: OptionsData; a: ResultActions; dismiss?: () => void }) {
  return (
    <div className="jk-task" data-layout="col" data-kind="options">
      <Head title={d.text} to="Pick one" onDismiss={dismiss} />
      <div className="grid grid-cols-2 gap-2.5">
        {d.options.map((o, i) => (
          <div key={o} className="group/opt relative">
            <button
              type="button"
              data-nodrag
              onClick={() => a.choose?.(i)}
              className="focus-ring flex h-full w-full flex-col gap-1.5 rounded-[12px] border border-[color:var(--pline)] bg-[color:var(--panel2)] p-3 text-left hover:border-[color:var(--acc)]"
            >
              <span className="text-[12.5px] font-semibold text-[color:var(--mute)]">Option {i + 1}</span>
              <p className="m-0 text-[13.5px]">{o}</p>
            </button>
            <button
              type="button"
              data-nodrag
              data-compact="true"
              onClick={() => a.moreLike?.(i)}
              className="jk-mini focus-ring absolute right-2 top-2 opacity-0 group-hover/opt:opacity-100 focus-visible:opacity-100"
            >
              4 more like this
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

const MINUTES = [10, 15, 25, 20, 5];

function PlanBody({ d, a, dismiss }: { d: PlanData; a: ResultActions; dismiss?: () => void }) {
  const left = d.steps.filter((s) => !s.done).length;
  return (
    <div className="jk-task" data-layout="col" data-kind="plan">
      <Head
        title={`Path to: ${d.text.replace(/^plan\s+/i, '')}`}
        to={`${left} of ${d.steps.length} steps left`}
        onDismiss={dismiss}
      />
      <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2.5 p-0">
        {d.steps.map((s, i) => (
          <li
            key={s.id}
            className={cx(
              'flex flex-col gap-2 rounded-[12px] border bg-[color:var(--panel2)] p-3',
              d.now === s.id && !s.done
                ? 'border-[color:var(--acc)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_25%,transparent)]'
                : 'border-[color:var(--pline)]',
            )}
          >
            <button
              type="button"
              data-nodrag
              onClick={() => a.toggleStep?.(s.id)}
              className={cx(
                'focus-ring grid h-[30px] w-[30px] place-items-center rounded-full border-[1.5px] text-[13px] font-bold',
                s.done
                  ? 'border-[color:var(--ok)] bg-[color:var(--ok)] text-white'
                  : 'border-ink bg-[color:var(--panel)]',
              )}
              aria-label={`Mark step ${i + 1} ${s.done ? 'not done' : 'done'}`}
            >
              {s.done ? '✓' : i + 1}
            </button>
            <p className={cx('m-0 text-[13.5px] font-medium', s.done && 'text-[color:var(--mute)] line-through')}>
              {s.text}
            </p>
            <span
              className={cx(
                'mt-auto text-[12px]',
                s.jody ? 'font-semibold text-[color:var(--acc-ink)]' : 'text-[color:var(--mute)]',
              )}
            >
              {s.jody ? 'Jody' : 'You'} · {MINUTES[i % 5]} min
            </span>
          </li>
        ))}
      </ol>
      {d.stuck && <Question q={d.stuck.q} chips={d.stuck.chips} onPick={a.unstick} />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" data-nodrag className="jk-mini focus-ring" onClick={a.stuck}>
          I&apos;m stuck, pick for me
        </button>
        {d.steps.some((s) => s.jody && !s.done) && (
          <button type="button" data-nodrag className="jk-mini focus-ring" onClick={a.doJodySteps}>
            Let Jody do its steps
          </button>
        )}
        <Button variant="ink" data-nodrag className={JD_BTN} disabled={!left} onClick={a.startNext}>
          Start next step
        </Button>
      </div>
    </div>
  );
}

function ScheduleBody({
  d,
  a,
  footer,
  dismiss,
}: {
  d: ScheduleData;
  a: ResultActions;
  footer?: ReactNode;
  dismiss?: () => void;
}) {
  return (
    <div className="jk-task" data-layout="col" data-kind="schedule">
      <Head
        title={d.self ? `Block time: ${d.text}` : `Meet ${d.who?.name}`}
        to={d.self ? '45 minutes' : '30 minutes'}
        onDismiss={dismiss}
      />
      <p className="m-0 text-[13.5px] text-[color:var(--mute)]">
        {d.self ? 'Free blocks in your calendar.' : `Times you and ${d.who?.name} are both free.`} Sample times until
        Jody reads your calendar.
      </p>
      <div className="flex flex-wrap gap-2">
        {d.slots.map((s, i) => (
          <Chip key={s.at} data-nodrag selected={d.pick === i} onClick={() => a.choose?.(i)}>
            {s.label}
          </Chip>
        ))}
      </div>
      {d.pick != null && footer}
    </div>
  );
}

function SummaryBody({ d, a, dismiss }: { d: SummaryData; a: ResultActions; dismiss?: () => void }) {
  return (
    <div className="jk-task" data-layout="col" data-kind="summary">
      <Head title="Summary" to={d.text} onDismiss={dismiss} />
      <ul className="m-0 flex flex-col gap-1.5 pl-[18px] text-[14px]">
        {d.lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <div className="flex justify-end gap-2">
        <Button variant="outline" data-nodrag className={JD_BTN} onClick={a.saveAsNote}>
          Save as note
        </Button>
        <Button variant="ink" data-nodrag className={JD_BTN} onClick={() => a.complete?.('Read the summary')}>
          Done
        </Button>
      </div>
    </div>
  );
}

function AnswerBody({ d, a, dismiss }: { d: AnswerData; a: ResultActions; dismiss?: () => void }) {
  return (
    <div className="jk-task" data-layout="col" data-kind="answer">
      <Head
        title={d.text}
        to={d.streaming ? 'Answering…' : d.error ? 'Could not answer' : 'Answer'}
        onDismiss={dismiss}
      />
      {d.error ? (
        <p className="m-0 text-[14px] text-[color:var(--mute)]">{d.error}</p>
      ) : (
        <p className="m-0 whitespace-pre-wrap text-[15px] leading-relaxed">{d.answer}</p>
      )}
      {!d.streaming && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="ghost"
            data-nodrag
            className={cx(JD_BTN, 'mr-auto !px-1 text-[color:var(--mute)] hover:text-ink')}
            onClick={a.optionsInstead}
          >
            Give me options
          </Button>
          {d.answer && (
            <Button variant="outline" data-nodrag className={JD_BTN} onClick={a.saveAsNote}>
              Save as note
            </Button>
          )}
          <Button
            variant="ink"
            data-nodrag
            className={JD_BTN}
            onClick={() => a.complete?.(d.answer ? `Answered: ${d.answer.slice(0, 80)}` : 'Closed')}
          >
            Done
          </Button>
        </div>
      )}
    </div>
  );
}

function DoneBody({
  summary,
  updated,
  timeZone,
  dismiss,
}: {
  summary?: string;
  updated?: number;
  timeZone?: string;
  dismiss?: () => void;
}) {
  const time = updated ? fmtTime(updated, { timeZone }) : '';
  return (
    <div className="jk-task" data-layout="row" data-kind="done">
      <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-[color:var(--ok-soft)] font-bold text-[color:var(--ok)]">
        ✓
      </span>
      <div className="min-w-0 flex-1">
        <b className="block truncate text-[14px]" title={summary}>
          {summary}
        </b>
        <small className="text-[12.5px] text-[color:var(--mute)]">{time ? `${time} · ` : ''}logged in History</small>
      </div>
      {dismiss && (
        <button type="button" data-nodrag className="jk-mini jk-task-hover focus-ring" onClick={dismiss}>
          Clear
        </button>
      )}
    </div>
  );
}

/**
 * Jody's task result card (tasks/Cards.jsx ResultCard): a head with her icon and a status, then the body of its kind (email,
 * delegate, options, plan, schedule, summary, answer), or a loading skeleton, a question, or the one-line done card. The send
 * and approval row is the host's `footer`; every action is a callback in `actions`.
 */
export const ResultCard = forwardRef<HTMLDivElement, ResultCardProps>(function ResultCard(
  { kind, state = 'ready', data, summary, updated, timeZone, actions = {}, footer, className, ...rest },
  ref,
) {
  const dismiss = actions.dismiss;
  let body: ReactNode;
  if (state === 'done') body = <DoneBody summary={summary} updated={updated} timeZone={timeZone} dismiss={dismiss} />;
  else if (state === 'loading')
    body = (
      <div
        className="jk-task"
        data-layout="col"
        data-kind={kind}
        data-state="loading"
        role="status"
        aria-label="Jody is working"
      >
        <Head title={KIND_TITLE[kind] || 'Working'} to="Jody is working…" onDismiss={dismiss} />
        <SkeletonBlock />
      </div>
    );
  else if (state === 'question') {
    const q = (data || { question: '' }) as QuestionData;
    body = (
      <div className="jk-task" data-layout="col" data-kind={kind} data-state="question">
        <Head
          title={q.q === 'context' ? 'A quick question' : KIND_TITLE[kind] || 'Question'}
          to="Needs you"
          onDismiss={dismiss}
        />
        <Question
          q={q.question}
          chips={q.chips}
          onPick={actions.answer}
          placeholder={q.q === 'who' ? 'Their name' : 'Tell Jody more…'}
        />
      </div>
    );
  } else if (!data) body = null;
  else if (kind === 'email') body = <EmailBody d={data as EmailData} a={actions} footer={footer} dismiss={dismiss} />;
  else if (kind === 'delegate')
    body = <DelegateBody d={data as DelegateData} a={actions} footer={footer} dismiss={dismiss} />;
  else if (kind === 'plan') body = <PlanBody d={data as PlanData} a={actions} dismiss={dismiss} />;
  else if (kind === 'schedule')
    body = <ScheduleBody d={data as ScheduleData} a={actions} footer={footer} dismiss={dismiss} />;
  else if (kind === 'summary') body = <SummaryBody d={data as SummaryData} a={actions} dismiss={dismiss} />;
  else if (kind === 'answer') body = <AnswerBody d={data as AnswerData} a={actions} dismiss={dismiss} />;
  else body = <OptionsBody d={data as OptionsData} a={actions} dismiss={dismiss} />;

  return (
    <div
      ref={ref}
      data-jk="result-card"
      data-kind={kind}
      data-state={state}
      className={cx('w-full', className)}
      {...rest}
    >
      {body}
    </div>
  );
});
