import { forwardRef, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { MessageSquare, MoreHorizontal, Pencil, PanelLeft, Search, SquarePen, Trash2, X } from 'lucide-react';
import { cx } from '../internal/cx';
import { useControllable } from '../internal/controllable';
import { Menu } from '../overlays/Menu';
import { ChatIconButton } from './ChatIconButton';
import { HIST_W } from './chatUi';
import { groupThreads, type GroupOptions } from './grouped';
import { mergeLabels, type ChatLabels } from './labels';
import type { ChatAccount, ChatThread } from './types';

export interface ChatHistoryProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  /** All threads. Sorting and day grouping happen here. */
  threads: readonly ChatThread[];
  /** Id of the open thread (highlighted), or `null`. */
  currentId?: string | null;
  /** Called with the thread id when a row is picked. */
  onSelect?: (id: string) => void;
  /** Called when New chat is pressed. */
  onNewChat?: () => void;
  /** Called with the id and the new title when a rename is committed (never with an empty title). */
  onRename?: (id: string, title: string) => void;
  /** Called with the id when Delete is chosen. No confirmation is shown. */
  onDelete?: (id: string) => void;
  /** Called by the fold (panel) button in the header. Hides the button when missing. */
  onClose?: () => void;
  /** Shows the "open the conversation" button in the header (the conversation column is folded). */
  conversationFolded?: boolean;
  /** Called by the open conversation button. */
  onOpenConversation?: () => void;
  /** Controlled search text. */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called with every search edit. */
  onQueryChange?: (q: string) => void;
  /** Epoch ms used to group by day. Defaults to the time of render. */
  now?: number;
  /** Options for the day grouping (start of today in another zone, translated headings). */
  groupOptions?: GroupOptions;
  /** The person shown in the footer. */
  account?: ChatAccount;
  /** Replaces the account footer entirely. */
  footer?: ReactNode;
  /** Width in px. Defaults to 268. Use `'100%'` to fill (drawer). */
  width?: number | string;
  /** Text overrides. */
  labels?: Partial<ChatLabels>;
}

/** The history column: New chat, search, rows grouped by day with a rename and delete menu, and an account footer. */
export const ChatHistory = forwardRef<HTMLDivElement, ChatHistoryProps>(function ChatHistory(
  {
    threads,
    currentId,
    onSelect,
    onNewChat,
    onRename,
    onDelete,
    onClose,
    conversationFolded,
    onOpenConversation,
    query,
    defaultQuery = '',
    onQueryChange,
    now,
    groupOptions,
    account,
    footer,
    width = HIST_W,
    labels,
    className,
    style,
    ...rest
  },
  ref,
) {
  const L = mergeLabels(labels);
  const [q, setQ] = useControllable({ value: query, defaultValue: defaultQuery, onChange: onQueryChange });
  const [searching, setSearching] = useState(!!q);
  const [editing, setEditing] = useState<string | null>(null);
  const cancelled = useRef(false);
  const clock = useRef(now ?? Date.now());
  const at = now ?? clock.current;
  const groups = useMemo(() => groupThreads(threads, q, at, groupOptions), [threads, q, at, groupOptions]);
  const who = account?.name || account?.email || L.you;

  const closeSearch = () => {
    setQ('');
    setSearching(false);
  };

  return (
    <div
      ref={ref}
      data-jk="chat-history"
      className={cx('flex h-full min-w-0 flex-col', className)}
      style={{ width, background: 'color-mix(in srgb, var(--panel2) 55%, var(--panel))', ...style }}
      {...rest}
    >
      <div className="flex h-[52px] shrink-0 items-center gap-1 px-2.5">
        {onClose && (
          <ChatIconButton label={L.closeHistory} onClick={onClose}>
            <PanelLeft size={18} />
          </ChatIconButton>
        )}
        <b className="ml-1 text-[15px] font-semibold">{L.historyTitle}</b>
        <span className="ml-auto" />
        {conversationFolded && (
          <ChatIconButton label={L.openConversation} onClick={onOpenConversation}>
            <MessageSquare size={17} />
          </ChatIconButton>
        )}
      </div>
      <div className="flex flex-col gap-0.5 px-2">
        <button
          type="button"
          onClick={onNewChat}
          className="tap focus-ring flex h-9 items-center gap-2.5 rounded-[9px] px-2 text-[14px] font-medium hover:bg-[color:var(--panel2)]"
        >
          <span className="grid h-6 w-6 place-items-center rounded-full bg-[color:var(--acc)] text-white">
            <SquarePen size={13} />
          </span>
          {L.newChat}
        </button>
        {searching ? (
          <label className="flex h-9 items-center gap-2 rounded-[9px] border border-[color:var(--pline)] bg-[color:var(--panel)] px-2 focus-within:border-[color:var(--acc)]">
            <Search size={15} className="text-[color:var(--mute)]" aria-hidden="true" />
            <input
              autoFocus
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') closeSearch();
              }}
              placeholder={L.searchPlaceholder}
              aria-label={L.searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-[color:var(--mute)] [&::-webkit-search-cancel-button]:hidden"
            />
            <button
              type="button"
              onClick={closeSearch}
              aria-label={L.closeSearch}
              className="tap focus-ring rounded-[5px]"
            >
              <X size={14} />
            </button>
          </label>
        ) : (
          <button
            type="button"
            onClick={() => setSearching(true)}
            className="tap focus-ring flex h-9 items-center gap-2.5 rounded-[9px] px-2 text-[14px] hover:bg-[color:var(--panel2)]"
          >
            <span className="grid h-6 w-6 place-items-center">
              <Search size={16} />
            </span>
            {L.search}
          </button>
        )}
      </div>
      <nav
        aria-label={L.historyTitle}
        data-scroll
        data-jk-part="list"
        className="mt-2 min-h-0 flex-1 overflow-y-auto px-2 pb-2"
        onWheel={(e) => !(e.ctrlKey || e.metaKey) && e.stopPropagation()}
      >
        {!groups.length && (
          <p className="px-2 py-3 text-[13px] text-[color:var(--mute)]">{q ? L.noMatch : L.noChats}</p>
        )}
        {groups.map((g) => (
          <div key={g.label} className="mb-2" role="group" aria-label={g.label}>
            <p className="m-0 px-2 pb-1 pt-2 text-[12px] font-medium text-[color:var(--mute)]" aria-hidden="true">
              {g.label}
            </p>
            {g.items.map((t) => (
              <div
                key={t.id}
                data-jk-part="row"
                className={cx(
                  'group/ch relative flex h-9 items-center rounded-[9px]',
                  t.id === currentId
                    ? 'bg-[color:var(--panel2)]'
                    : 'hover:bg-[color:color-mix(in_srgb,var(--panel2)_70%,transparent)]',
                )}
              >
                {editing === t.id ? (
                  <input
                    autoFocus
                    defaultValue={t.title}
                    aria-label={L.renameChat}
                    onBlur={(e) => {
                      if (!cancelled.current && e.target.value.trim()) onRename?.(t.id, e.target.value.trim());
                      cancelled.current = false;
                      setEditing(null);
                    }}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') e.currentTarget.blur();
                      if (e.key === 'Escape') {
                        cancelled.current = true;
                        e.currentTarget.blur();
                      }
                    }}
                    className="mx-1 h-7 min-w-0 flex-1 rounded-[6px] border border-[color:var(--acc)] bg-[color:var(--panel)] px-1.5 text-[13.5px] outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelect?.(t.id)}
                    aria-current={t.id === currentId ? 'true' : undefined}
                    className="focus-ring h-full min-w-0 flex-1 truncate rounded-[9px] px-2 text-left text-[13.5px]"
                    title={t.title}
                  >
                    {t.title}
                  </button>
                )}
                {editing !== t.id && (
                  <Menu
                    placement="bottom-end"
                    aria-label={L.moreFor(t.title)}
                    trigger={({ open, ...p }) => (
                      <button
                        {...p}
                        type="button"
                        aria-label={L.moreFor(t.title)}
                        className={cx(
                          'tap focus-ring mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-[7px] text-[color:var(--mute)] hover:text-ink focus-visible:opacity-100 group-focus-within/ch:opacity-100',
                          open ? 'opacity-100' : 'opacity-0 group-hover/ch:opacity-100 touch:opacity-100',
                        )}
                      >
                        <MoreHorizontal size={16} />
                      </button>
                    )}
                    items={[
                      { id: 'rename', label: L.rename, icon: <Pencil size={14} />, onSelect: () => setEditing(t.id) },
                      { id: 'delete', label: L.delete, icon: <Trash2 size={14} />, onSelect: () => onDelete?.(t.id) },
                    ]}
                  />
                )}
              </div>
            ))}
          </div>
        ))}
      </nav>
      {footer ?? (
        <div className="flex h-[56px] shrink-0 items-center gap-2.5 border-t border-[color:var(--pline)] px-3.5">
          <span
            aria-hidden="true"
            className="grid h-8 w-8 place-items-center rounded-full bg-[color:var(--inkp)] text-[13px] font-semibold text-[color:var(--panel)]"
          >
            {who.charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[13.5px] font-semibold">{who}</b>
            <span className="block truncate text-[11.5px] text-[color:var(--mute)]">{L.historyFooter}</span>
          </span>
        </div>
      )}
    </div>
  );
});
