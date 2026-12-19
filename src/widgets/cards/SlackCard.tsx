import { forwardRef } from 'react';
import { IconSlackMark } from '../../icons/connectors';
import { Avatar } from '../../primitives/Avatar';
import { ConnectorCard, type ConnectorCardLabels, type ConnectorCardProps } from './ConnectorCard';
import {
  agoShort,
  MiniButton,
  type ConnectorPreset,
  type ConnectorRow,
  type ConnectorRowCtx,
} from './connectorPresets';
import { SLACK_LABELS, type SlackLabels } from './slack/labels';
import { SlackThread } from './slack/SlackThread';
import { useSlackReply, type SlackReplyHandlers } from './slack/useSlackReply';

export type { SlackLabels } from './slack/labels';
export type { SlackDraftContext, SlackDraftResult, SlackReplyHandlers } from './slack/useSlackReply';

/** What the card passes to its rows: the reply handlers and the copy. */
interface SlackRowExtra extends SlackReplyHandlers {
  labels?: SlackLabels;
}

/** One mention: photo, who, where and when, the text, why it ranks, and Reply / Put on board / Open in Slack. Reply opens Slack's thread look. */
function Mention({
  row,
  ctx,
  showWhy,
  labels: L,
}: {
  row: ConnectorRow;
  ctx: ConnectorRowCtx;
  showWhy: boolean;
  labels: Required<SlackLabels>;
}) {
  const extra = (ctx.extra || {}) as SlackRowExtra;
  const reply = useSlackReply(row, extra, L);
  const actions = (
    <>
      <MiniButton onClick={() => ctx.onAction(row, 'board')}>{L.putOnBoard}</MiniButton>
      {row.permalink && (
        <a className="jk-mini focus-ring" href={row.permalink} target="_blank" rel="noopener noreferrer">
          {L.openInSlack}
        </a>
      )}
    </>
  );
  if (reply.open) return <SlackThread row={row} reply={reply} labels={L} actions={actions} />;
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
              <span className="sr-only"> {L.unread}</span>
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
        {!showWhy && row.answered && (
          <div className="mt-0.5 text-[11.5px] text-[color:var(--mute)]">{L.youReplied}</div>
        )}
        <div className="mt-1.5 flex flex-wrap gap-1.5" data-nodrag>
          <MiniButton onClick={reply.openThread}>{L.reply}</MiniButton>
          {actions}
        </div>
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
  renderRow: (row, ctx) => (
    <Mention
      key={row.id}
      row={row}
      ctx={ctx}
      showWhy={ctx.view === 'important'}
      labels={{ ...SLACK_LABELS, ...((ctx.extra as SlackRowExtra | undefined)?.labels ?? {}) }}
    />
  ),
};

export interface SlackCardProps
  extends Omit<ConnectorCardProps, 'source' | 'rowExtra' | 'badge' | 'counts' | 'labels'>, SlackReplyHandlers {
  /** Copy: the connector card's texts plus the Slack rows and reply thread (`SlackLabels`), English defaults. */
  labels?: Partial<ConnectorCardLabels> & SlackLabels;
}

/** The Slack card: a ConnectorCard with the Slack preset. The unread count shows next to the title. */
export const SlackCard = forwardRef<HTMLDivElement, SlackCardProps>(function SlackCard(
  { onDraft, onSend, labels, rows, ...rest },
  ref,
) {
  const unread = rows ? rows.filter((r) => r.unread).length : 0;
  return (
    <ConnectorCard
      ref={ref}
      source={SLACK_PRESET}
      rows={rows}
      labels={labels}
      badge={unread || undefined}
      rowExtra={{ onDraft, onSend, labels } satisfies SlackRowExtra}
      {...rest}
    />
  );
});
