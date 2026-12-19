import { useState } from 'react';
import { cx } from '../../internal/cx';
import { CardFrameTabs } from './CardFrameTabs';
import { fmtRel, senderInitials, type TimeFormatOptions } from './format';
import { widgetStateBody, type WidgetStateProps } from './widgetState';

/** A mail thread. */
export interface InboxThread {
  id: string;
  subject: string;
  /** Sender, optionally with `<address>`. */
  from: string;
  snippet?: string;
  /** Last message, epoch ms. */
  at?: number;
  unread?: boolean;
  url?: string;
  /** Address of the account the thread belongs to. Matches `InboxAccount.email`; used by the account tabs. */
  account?: string;
}

/** One connected mailbox. When `InboxProps.accounts` is set the widget shows a tab strip. */
export interface InboxAccount {
  /** Address, also the tab's id. */
  email: string;
  /** False when Google signed the account out and it needs reconnecting. Default true. */
  ok?: boolean;
  /** Why it is not ok, added to the hover text. */
  reason?: string;
}

export interface InboxLabels {
  /** Default "Inbox zero on what matters." */
  empty?: string;
  /** Default "Put on board". */
  putOnBoard?: string;
  /** Default "Reply with Jody". */
  reply?: string;
  /** Between subject and snippet. Default " · ". */
  separator?: string;
  /** Name of the tab strip. Default "Gmail accounts". */
  accounts?: string;
  /** First tab. Default "All". */
  all?: string;
  /** Title and name of the "+" button. Default "Add another Gmail". */
  addAccount?: string;
  /** Name of the dot on an account that needs reconnecting. Default "needs reconnecting". */
  needsReconnect?: string;
  /** Text before the button when the open account is signed out; `{account}` is the address. Default "Google signed {account} out of Jody." */
  signedOut?: string;
  /** Default "Reconnect". */
  reconnect?: string;
}

/** Tab text of an account: the name before the @, with the domain's first label added when two accounts share the name. */
export function inboxAccountName(email: string, all: ReadonlyArray<string>): string {
  const [name = '', domain = ''] = String(email || '').split('@');
  return all.filter((e) => e.split('@')[0] === name).length > 1 ? `${name}@${domain.split('.')[0]}` : name;
}

const ALL_TAB = '__all';

export interface InboxProps extends WidgetStateProps, TimeFormatOptions {
  /** Threads, newest first. */
  threads: InboxThread[];
  /** Short tags by thread id that replace the snippet (the recipe's AI sections). */
  tags?: Record<string, string>;
  /** Current time in ms, for "12m ago". Default `Date.now()`. */
  now?: number;
  /** Called with a thread when its text is pressed. */
  onOpen?: (thread: InboxThread) => void;
  /** "Put on board": the button shows when this is set. */
  onPutOnBoard?: (thread: InboxThread) => void;
  /** "Reply with Jody": the button shows when this is set. */
  onReplyWithJody?: (thread: InboxThread) => void;
  /**
   * Connected mailboxes. Optional: when set, a tab strip shows "All" and one tab per account (threads match by
   * `InboxThread.account`). Without it the widget draws as before.
   */
  accounts?: InboxAccount[];
  /** The "+" button of the tab strip. Called with no arguments; the host opens its sign-in. */
  onAddAccount?: () => void;
  /** "Reconnect" under an empty account that needs reconnecting. Called with the account's address. */
  onReconnect?: (account: string) => void;
  /** Copy. */
  labels?: InboxLabels;
}

/** Mail that matters: avatar, sender, subject and tag, time, and two actions (renderers/index.jsx:64-89). */
export function Inbox({
  threads: allThreads,
  accounts,
  onAddAccount,
  onReconnect,
  tags = {},
  now: nowProp,
  onOpen,
  onPutOnBoard,
  onReplyWithJody,
  labels,
  locale,
  timeZone,
  ...st
}: InboxProps) {
  const [tab, setTab] = useState(ALL_TAB);
  const emptyText = labels?.empty ?? 'Inbox zero on what matters.';
  const empty = widgetStateBody(st, !allThreads.length && !accounts, emptyText, 'inbox');
  if (empty) return empty;
  const now = nowProp ?? Date.now();
  const sep = labels?.separator ?? ' · ';
  const emails = accounts?.map((a) => a.email) ?? [];
  const cur = accounts?.find((a) => a.email === tab);
  const threads = cur ? allThreads.filter((t) => t.account === cur.email) : allThreads;
  const strip = accounts && (
    <div data-jk-part="accounts" data-nodrag className="flex items-center gap-1 px-3 pb-2 pt-1">
      <CardFrameTabs
        label={labels?.accounts ?? 'Gmail accounts'}
        value={cur ? cur.email : ALL_TAB}
        onChange={setTab}
        tabs={[
          { id: ALL_TAB, title: labels?.all ?? 'All' },
          ...accounts.map((a) => {
            const ok = a.ok !== false;
            const hover = ok ? a.email : `${a.email}: ${a.reason || labels?.needsReconnect || 'needs reconnecting'}`;
            return {
              id: a.email,
              title: inboxAccountName(a.email, emails),
              icon: ok ? (
                <span title={hover} className="text-[11px] font-semibold text-[color:var(--mute)]">
                  {allThreads.filter((t) => t.account === a.email).length}
                </span>
              ) : (
                <span
                  title={hover}
                  role="img"
                  aria-label={labels?.needsReconnect ?? 'needs reconnecting'}
                  className="h-1.5 w-1.5 rounded-full bg-loss"
                />
              ),
            };
          }),
        ]}
      />
      <button
        type="button"
        data-jk-interactive=""
        title={labels?.addAccount ?? 'Add another Gmail'}
        aria-label={labels?.addAccount ?? 'Add another Gmail'}
        onClick={() => onAddAccount?.()}
        className="focus-ring grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] text-[15px] text-[color:var(--mute)] hover:text-ink"
      >
        +
      </button>
    </div>
  );
  if (accounts && !threads.length)
    return (
      <div data-jk="widget-inbox" data-state="ready" className={st.className}>
        {strip}
        {cur && cur.ok === false ? (
          <div className="px-4 pb-4 text-[13px] text-[color:var(--mute)]" data-jk-part="signed-out">
            {(labels?.signedOut ?? 'Google signed {account} out of Jody.').replace('{account}', cur.email)}{' '}
            <button
              type="button"
              data-nodrag
              data-jk-interactive=""
              className="jk-wmini focus-ring"
              onClick={() => onReconnect?.(cur.email)}
            >
              {labels?.reconnect ?? 'Reconnect'}
            </button>
          </div>
        ) : (
          <p className="m-0 px-4 pb-4 text-[13px] text-[color:var(--mute)]">{emptyText}</p>
        )}
      </div>
    );
  const list = (
    <ul data-jk="widget-inbox" data-state="ready" className={cx('m-0 list-none p-0', st.className)}>
      {threads.map((t) => {
        const tail = tags[t.id] || t.snippet;
        const text = (
          <>
            <b className={cx('block truncate text-[14px] text-ink', t.unread ? 'font-bold' : 'font-semibold')}>
              {t.from}
              {accounts && !cur && t.account && (
                <span className="ml-1.5 text-[11.5px] font-normal text-[color:var(--mute)]">
                  · {inboxAccountName(t.account, emails)}
                </span>
              )}
            </b>
            <span className="line-clamp-2 block text-[13px] text-[color:var(--mute)]">
              {t.subject}
              {tail ? `${sep}${tail}` : ''}
            </span>
          </>
        );
        return (
          <li
            key={`${t.account || ''}:${t.id}`}
            data-jk-part="row"
            data-unread={t.unread ? '' : undefined}
            className="grid grid-cols-[36px_1fr_auto] items-start gap-2.5 border-t border-[color:var(--pline)] px-4 py-2.5 first:border-t-0"
          >
            <span
              aria-hidden
              className="grid h-9 w-9 place-items-center rounded-full bg-[color:var(--acc-soft)] text-[13px] font-semibold text-[color:var(--acc-ink)]"
            >
              {senderInitials(t.from)}
            </span>
            {onOpen ? (
              <button
                type="button"
                data-jk-interactive=""
                onClick={() => onOpen(t)}
                className="focus-ring min-w-0 text-left"
              >
                {text}
              </button>
            ) : (
              <div className="min-w-0">{text}</div>
            )}
            <time className="whitespace-nowrap text-[12px] text-[color:var(--mute)]">
              {t.at ? fmtRel(t.at, now, { locale, timeZone }) : ''}
            </time>
            {(onPutOnBoard || onReplyWithJody) && (
              <div className="col-start-2 col-end-4 flex flex-wrap gap-1.5">
                {onPutOnBoard && (
                  <button
                    type="button"
                    data-jk-interactive=""
                    className="jk-wmini focus-ring"
                    onClick={() => onPutOnBoard(t)}
                  >
                    {labels?.putOnBoard ?? 'Put on board'}
                  </button>
                )}
                {onReplyWithJody && (
                  <button
                    type="button"
                    data-jk-interactive=""
                    className="jk-wmini focus-ring"
                    onClick={() => onReplyWithJody(t)}
                  >
                    {labels?.reply ?? 'Reply with Jody'}
                  </button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
  if (!accounts) return list;
  return (
    <>
      {strip}
      {list}
    </>
  );
}
