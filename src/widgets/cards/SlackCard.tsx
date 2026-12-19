import { forwardRef, useEffect, useRef, useState } from 'react';
import { IconSlackMark } from '../../icons/connectors';
import { Avatar } from '../../primitives/Avatar';
import { ConnectorCard, type ConnectorCardProps } from './ConnectorCard';
import {
  agoShort,
  MiniButton,
  type ConnectorPreset,
  type ConnectorRow,
  type ConnectorRowCtx,
} from './connectorPresets';

/** Reply handlers of the Slack card, passed to its rows. */
export interface SlackReplyHandlers {
  /** Draft or polish a reply. Resolve with the text to put in the box. */
  onDraft?: (row: ConnectorRow, current: string) => Promise<string | void> | string | void;
  /** Send the reply as the user. Resolve when Slack took it. */
  onSend?: (row: ConnectorRow, text: string) => Promise<void> | void;
}

type ReplyState = null | 'drafting' | 'sending' | 'sent';

/** One mention: photo, who, where and when, the text, why it ranks, and Reply / Put on board / Open in Slack. */
function Mention({ row, ctx, showWhy }: { row: ConnectorRow; ctx: ConnectorRowCtx; showWhy: boolean }) {
  const h = (ctx.extra || {}) as SlackReplyHandlers;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [state, setState] = useState<ReplyState>(null);
  const [err, setErr] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (open) box.current?.focus();
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const draft = async () => {
    setState('drafting');
    setErr('');
    try {
      const out = await h.onDraft?.(row, text);
      if (typeof out === 'string' && out.trim()) setText(out.trim());
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not draft it');
    } finally {
      setState(null);
    }
  };
  const send = async () => {
    if (!text.trim()) return;
    setState('sending');
    setErr('');
    try {
      await h.onSend?.(row, text);
      setState('sent');
      timer.current = setTimeout(() => {
        setOpen(false);
        setText('');
        setState(null);
      }, 1200);
    } catch (e) {
      setState(null);
      setErr(e instanceof Error ? e.message : 'Not sent');
    }
  };

  return (
    <div className="jk-conn-row" data-lead="36" data-jk-part="row" data-unread={row.unread ? 'true' : undefined}>
      <Avatar src={row.photo} name={row.who} size="md" tone="blue" />
      <div className="min-w-0">
        <b className="block truncate text-[14px]">
          {row.who}{' '}
          <span className="font-normal text-[color:var(--mute)]">
            · {row.where} · {agoShort(row.at, ctx.now)}
          </span>
          {row.unread && (
            <>
              <i
                className="ml-1.5 inline-block h-[7px] w-[7px] rounded-full align-middle"
                style={{ background: 'var(--acc)' }}
                aria-hidden="true"
              />
              <span className="sr-only"> (unread)</span>
            </>
          )}
        </b>
        <p className="m-0 line-clamp-3 whitespace-pre-line text-[13px] text-[color:var(--mute)]">{row.text}</p>
        {showWhy && row.reasons && row.reasons.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {row.reasons.map((r) => (
              <span key={r} className="jk-conn-pill">
                {r}
              </span>
            ))}
          </div>
        )}
        {!showWhy && row.answered && <div className="mt-0.5 text-[11.5px] text-[color:var(--mute)]">You replied</div>}
        {open ? (
          <div className="mt-2 flex flex-col gap-1.5" data-nodrag>
            <textarea
              ref={box}
              data-typing
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') setOpen(false);
              }}
              rows={3}
              placeholder={`Reply to ${row.who}…`}
              aria-label={`Reply to ${row.who}`}
              className="jk-conn-area"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" className="jk-mini focus-ring" onClick={draft} disabled={!!state}>
                {state === 'drafting' ? 'Jody is drafting…' : text.trim() ? 'Jody, polish it' : 'Jody, draft it'}
              </button>
              <button
                type="button"
                className="focus-ring h-8 rounded-[10px] border border-[color:var(--inkp)] bg-[color:var(--inkp)] px-3 text-[13px] font-semibold text-[color:var(--panel)] disabled:opacity-40"
                onClick={send}
                disabled={!text.trim() || !!state}
                title="Sends it to Slack as you"
              >
                {state === 'sending' ? 'Sending…' : state === 'sent' ? 'Sent' : 'Send'}
              </button>
              <button type="button" className="jk-mini focus-ring" onClick={() => setOpen(false)}>
                Cancel
              </button>
            </div>
            {err && <p className="m-0 text-[12.5px] text-ink">{err}</p>}
          </div>
        ) : (
          <div className="mt-1.5 flex flex-wrap gap-1.5" data-nodrag>
            <MiniButton onClick={() => setOpen(true)}>Reply</MiniButton>
            <MiniButton onClick={() => ctx.onAction(row, 'board')}>Put on board</MiniButton>
            {row.permalink && (
              <a className="jk-mini focus-ring" href={row.permalink} target="_blank" rel="noopener noreferrer">
                Open in Slack
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** The Slack preset: two tabs (Important ranked by score, All mentions), mention rows with photos and an inline reply. */
export const SLACK_PRESET: ConnectorPreset = {
  key: 'slack',
  name: 'Slack',
  headerTitle: 'Mentions',
  icon: IconSlackMark,
  views: [
    { id: 'important', label: 'Important' },
    { id: 'all', label: 'All mentions' },
  ],
  connect: {
    mode: 'button',
    intro: 'Connect Slack to see the messages that mention you, and answer them from here.',
    label: 'Connect Slack',
    busyLabel: 'Connecting…',
  },
  reads: [
    'Reads the messages where you’re mentioned',
    'Sends a reply as you only when you press Send',
    'Your messages stay on this computer',
  ],
  empty: {},
  emptyFallback: 'Nothing here right now.',
  emptyAll: 'Nobody has mentioned you lately.',
  lead: 36,
  listCap: 520,
  alwaysDisconnect: true,
  tabsWithRows: true,
  rowsFor: (rows, view) =>
    view === 'important'
      ? rows.filter((m) => m.important).sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || (b.at ?? 0) - (a.at ?? 0))
      : rows,
  countFor: (rows, view) => (view === 'important' ? rows.filter((m) => m.important).length : rows.length),
  emptyFor: (view, ctx) =>
    view === 'important' ? (
      <>
        Nothing needs you right now.{' '}
        <button
          type="button"
          data-nodrag
          className="text-ink underline underline-offset-2"
          onClick={() => ctx.setView('all')}
        >
          See all mentions
        </button>
      </>
    ) : undefined,
  renderRow: (row, ctx) => <Mention key={row.id} row={row} ctx={ctx} showWhy={ctx.view === 'important'} />,
};

export interface SlackCardProps
  extends Omit<ConnectorCardProps, 'source' | 'rowExtra' | 'badge' | 'counts'>, SlackReplyHandlers {}

/** The Slack card: a ConnectorCard with the Slack preset. The unread count shows next to the title. */
export const SlackCard = forwardRef<HTMLDivElement, SlackCardProps>(function SlackCard(
  { onDraft, onSend, rows, ...rest },
  ref,
) {
  const unread = rows ? rows.filter((r) => r.unread).length : 0;
  return (
    <ConnectorCard
      ref={ref}
      source={SLACK_PRESET}
      rows={rows}
      badge={unread || undefined}
      rowExtra={{ onDraft, onSend } satisfies SlackReplyHandlers}
      {...rest}
    />
  );
});
