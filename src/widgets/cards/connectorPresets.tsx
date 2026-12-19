import type { ComponentType, ReactNode } from 'react';
import {
  Check,
  CircleDot,
  FileText,
  GitPullRequest,
  ListTodo,
  MessagesSquare,
  NotebookText,
  Sheet,
  X,
} from 'lucide-react';

/** One row from a connector. Fields are the ones jody-app's connectors return; each source uses its own subset. */
export interface ConnectorRow {
  /** Stable id. */
  id: string;
  /** Title (issue, pull request, page, doc, sheet). Slack and Teams rows use `text` instead. */
  title: string;
  /** Where the row opens. */
  url?: string;
  /** Short key such as "PLT-212" or "orchard/web#482". */
  key?: string;
  /** Workflow state ("In progress"). */
  state?: string;
  /** Team, channel or place. */
  where?: string;
  /** Due or target date, ISO `YYYY-MM-DD`. */
  due?: string;
  /** Dot color of a Linear issue (any CSS color). */
  color?: string;
  /** Linear priority, 1 is urgent. Shown as a pill up to 2. */
  priority?: number;
  /** Pill text for `priority`. */
  priorityLabel?: string;
  /** Project lead. */
  lead?: string;
  /** Project progress, 0 to 1. */
  progress?: number;
  /** Photo of a pull request author. */
  avatar?: string;
  /** Pull request author. */
  author?: string;
  /** Epoch ms of the last change or message. */
  at?: number;
  /** CI result. */
  checks?: 'passing' | 'failing' | 'running';
  /** Review state ("Approved"). */
  review?: string;
  /** Labels shown as pills. */
  labels?: string[];
  /** Draft pull request. */
  draft?: boolean;
  /** Emoji icon of a Notion page. */
  icon?: string;
  /** Person for Notion rows and chat messages. */
  who?: string;
  /** Who shared a doc. */
  from?: string;
  /** Doc owner. */
  owner?: string;
  /** Who edited last. */
  by?: string;
  /** Epoch ms the doc was shared. */
  shared?: number;
  /** Profile photo of a message author. */
  photo?: string;
  /** Message text (Teams, Slack). */
  text?: string;
  /** Why a message ranks as important. */
  reasons?: string[];
  /** You already replied. */
  answered?: boolean;
  /** Slack: marked important by the ranking. */
  important?: boolean;
  /** Slack: ranking score, higher first. */
  score?: number;
  /** Slack: not read yet. */
  unread?: boolean;
  /** Slack: link to the message. */
  permalink?: string;
  /** Slack: replies in the thread. */
  replies?: number;
  /** Slack: a direct message. The thread then shows the person's name and the box says "Message {name}". `where === 'DM'` counts too. */
  isDm?: boolean;
}

/** What a row renderer gets besides the row. */
export interface ConnectorRowCtx {
  /** The view being shown. */
  view: string;
  /** "Now" in epoch ms, for the relative times. */
  now: number;
  /** Open a row (its title, "Open in Teams"). */
  onOpen: (row: ConnectorRow) => void;
  /** A row action: `board` puts it on the board, `table` puts a sheet on the board as a table. */
  onAction: (row: ConnectorRow, action: string) => void;
  /** Extra data of the host card (the Slack card passes its reply handlers). */
  extra?: unknown;
  /** Switch the card's view. */
  setView: (view: string) => void;
}

/** How a source connects. */
export type ConnectorConnect =
  | { mode: 'key'; origin: string; where: string; url: string; placeholder: string }
  | { mode: 'google'; hint: string }
  | { mode: 'oauth'; provider: string; origins: string[] }
  | { mode: 'button'; intro: string; label: string; busyLabel: string };

/** A connector source: labels, empty texts, icon and row renderer. The CONN table of jody-app's ConnCard. */
export interface ConnectorPreset {
  /** Source key, also the logo file name in jody-app (`brand/<key>.png`). */
  key: string;
  /** Display name. */
  name: string;
  /** Icon used when the logo image is missing. */
  icon: ComponentType<{ size?: number | string; className?: string }>;
  /** View tabs, in order. */
  views: { id: string; label: string }[];
  /** How the card connects. */
  connect: ConnectorConnect;
  /** Bullets above the connect form: what it reads, and what it never does. */
  reads: string[];
  /** Last bullet of the connect form ("The key stays on this computer, sealed"). */
  sealed?: string;
  /** Empty text per view. */
  empty: Record<string, string>;
  /** Empty text for a view without its own. */
  emptyFallback: string;
  /** Header title. Defaults to `name`. */
  headerTitle?: string;
  /** Left column of the row grid: 28 (icon) or 36 (photo). */
  lead: 28 | 36;
  /** Max height of the list in px when the height is not set by the user. */
  listCap: number;
  /** Show Disconnect for every connected state (Slack) instead of only key and oauth sources. */
  alwaysDisconnect?: boolean;
  /** Show the tabs only once there are rows (Slack). */
  tabsWithRows?: boolean;
  /** Text for a source with no rows at all, before any tab (Slack). */
  emptyAll?: string;
  /** Rows of a view. Defaults to all rows as given. */
  rowsFor?: (rows: ConnectorRow[], view: string) => ConnectorRow[];
  /** Tab counts from the rows. Defaults to the `counts` prop. */
  countFor?: (rows: ConnectorRow[], view: string) => number;
  /** Empty content for a view, when plain text is not enough. */
  emptyFor?: (view: string, ctx: ConnectorRowCtx) => ReactNode;
  /** Where "See all" goes when the first row has no better answer. */
  seeAllUrl?: (rows: ConnectorRow[]) => string | undefined;
  /** Renders one row. */
  renderRow: (row: ConnectorRow, ctx: ConnectorRowCtx) => ReactNode;
}

/** "now", "5m", "3h", "2d" (no "ago": the connector cards' own style). */
export function agoShort(t: number | undefined, now: number): string {
  if (!t) return '';
  const m = Math.round((now - t) / 60000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

/** "Jun 30" from an ISO date, in UTC like the original. */
export function dayLabel(d: string | undefined): string {
  if (!d) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`),
  );
}

const dot = (parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');

/** A pill under a row title. */
export interface RowChip {
  text: string;
  icon?: ReactNode;
}

interface ConnRowProps {
  icon: ReactNode;
  title: string;
  meta?: string;
  chips?: RowChip[];
  url?: string;
  actions?: ReactNode;
  onOpen: () => void;
}

/** The shared row of the connector cards: icon cell, title button, meta, pills and actions. */
export function ConnRow({ icon, title, meta, chips = [], url, actions, onOpen }: ConnRowProps) {
  return (
    <div className="jk-conn-row" data-lead="28" data-jk-part="row">
      <span className="grid h-7 w-7 place-items-center">{icon}</span>
      <div className="min-w-0">
        <button
          type="button"
          data-nodrag
          className="jk-conn-rowtitle focus-ring"
          onClick={onOpen}
          disabled={!url}
          title={title}
        >
          {title}
        </button>
        {meta && <p className="jk-conn-meta">{meta}</p>}
        {chips.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {chips.map((c) => (
              <span key={c.text} className="jk-conn-pill">
                {c.icon}
                {c.text}
              </span>
            ))}
          </div>
        )}
        {actions && (
          <div className="mt-1.5 flex flex-wrap gap-1.5" data-nodrag>
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

/** The small outlined action button of a row. */
export function MiniButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="jk-mini focus-ring" onClick={onClick}>
      {children}
    </button>
  );
}

const muted = 'text-[color:var(--mute)]';
const CHECK_ICON: Record<NonNullable<ConnectorRow['checks']>, ReactNode> = {
  passing: <Check size={11} aria-hidden />,
  failing: <X size={11} aria-hidden />,
  running: <CircleDot size={11} aria-hidden />,
};

function Dot({ color }: { color?: string }) {
  return <i className="block h-2.5 w-2.5 rounded-full" style={{ background: color || 'var(--mute)' }} />;
}

function initialsOf(name: string | undefined): string {
  return (
    String(name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('') || '?'
  );
}

/** A Teams message: who, where, when, what they said, why it matters, and what you can do. */
function MessageRow({ row, ctx }: { row: ConnectorRow; ctx: ConnectorRowCtx }) {
  const pills = [...(row.answered ? ['Answered'] : []), ...(row.reasons || [])];
  return (
    <div className="jk-conn-row" data-lead="28" data-jk-part="row">
      {row.photo ? (
        <img
          src={row.photo}
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 rounded-full object-cover"
          draggable={false}
        />
      ) : (
        <span
          className="grid h-7 w-7 place-items-center rounded-full bg-[color:var(--panel2)] text-[11px] font-semibold text-[color:var(--mute)]"
          aria-hidden
        >
          {initialsOf(row.who)}
        </span>
      )}
      <div className="min-w-0">
        <p className="m-0 flex min-w-0 items-baseline gap-1.5 text-[12.5px] text-[color:var(--mute)]">
          <b className="truncate text-[13.5px] font-semibold text-ink">{row.who}</b>
          <span className="truncate">{row.where}</span>
          <span className="ml-auto flex-none">{agoShort(row.at, ctx.now)}</span>
        </p>
        <p className="m-0 mt-0.5 line-clamp-3 text-[13.5px] leading-[1.4] text-ink" title={row.text}>
          {row.text}
        </p>
        {pills.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {pills.map((r) => (
              <span key={r} className="jk-conn-pill">
                {r}
              </span>
            ))}
          </div>
        )}
        <div className="mt-1.5 flex flex-wrap gap-1.5" data-nodrag>
          {row.url && <MiniButton onClick={() => ctx.onOpen(row)}>Open in Teams</MiniButton>}
          <MiniButton onClick={() => ctx.onAction(row, 'board')}>Put on board</MiniButton>
        </div>
      </div>
    </div>
  );
}

const board = (row: ConnectorRow, ctx: ConnectorRowCtx) => (
  <MiniButton onClick={() => ctx.onAction(row, 'board')}>Put on board</MiniButton>
);
const keyBullet = 'The key stays on this computer, sealed';

/** The six connector presets of jody-app's CONN table (tasks/ConnCard.jsx:14-21): labels, empty texts, icon and row renderer. */
export const CONNECTORS = {
  linear: {
    key: 'linear',
    name: 'Linear',
    icon: ListTodo,
    views: [
      { id: 'issues', label: 'My issues' },
      { id: 'projects', label: 'Projects' },
    ],
    connect: {
      mode: 'key',
      origin: 'https://api.linear.app/*',
      where: 'Linear: Settings, Security & access, Personal API keys',
      url: 'https://linear.app/settings/account/security',
      placeholder: 'lin_api_…',
    },
    reads: ['Reads the issues assigned to you and your projects', 'Never changes anything in Linear'],
    sealed: keyBullet,
    empty: { issues: 'Nothing open is assigned to you.', projects: 'No active projects.' },
    emptyFallback: 'Nothing here right now.',
    lead: 28,
    listCap: 460,
    renderRow(x, ctx) {
      const onOpen = () => ctx.onOpen(x);
      if (ctx.view === 'projects') {
        const pct = Math.round((x.progress ?? 0) * 100);
        return (
          <ConnRow
            key={x.id}
            icon={<ListTodo size={16} className={muted} />}
            title={x.title}
            url={x.url}
            onOpen={onOpen}
            meta={dot([x.state, x.lead, x.due && `Target ${dayLabel(x.due)}`])}
            chips={[
              {
                text: `${pct}% done`,
                icon: (
                  <span className="relative block h-[5px] w-10 overflow-hidden rounded-full bg-[color:var(--pline)]">
                    <span
                      className="absolute inset-y-0 left-0 rounded-full"
                      style={{ width: `${pct}%`, background: 'var(--viz-1)' }}
                    />
                  </span>
                ),
              },
            ]}
          />
        );
      }
      return (
        <ConnRow
          key={x.id}
          icon={<Dot color={x.color} />}
          title={x.title}
          url={x.url}
          onOpen={onOpen}
          meta={dot([x.key, x.state, x.where, x.due && `Due ${dayLabel(x.due)}`])}
          chips={x.priority && x.priority <= 2 && x.priorityLabel ? [{ text: x.priorityLabel }] : []}
          actions={board(x, ctx)}
        />
      );
    },
  },
  github: {
    key: 'github',
    name: 'GitHub',
    icon: GitPullRequest,
    views: [
      { id: 'reviews', label: 'Reviews for you' },
      { id: 'mine', label: 'My pull requests' },
      { id: 'issues', label: 'Issues' },
    ],
    connect: {
      mode: 'key',
      origin: 'https://api.github.com/*',
      where: 'GitHub: Settings, Developer settings, Personal access tokens (read access to pull requests and issues)',
      url: 'https://github.com/settings/personal-access-tokens',
      placeholder: 'github_pat_… or ghp_…',
    },
    reads: [
      'Reads pull requests waiting on you, yours, and issues assigned to you',
      'Never comments, merges or changes anything',
    ],
    sealed: keyBullet,
    empty: {
      reviews: 'No pull requests are waiting on your review.',
      mine: 'You have no open pull requests.',
      issues: 'No open issues are assigned to you.',
    },
    emptyFallback: 'Nothing here right now.',
    lead: 28,
    listCap: 460,
    seeAllUrl: () => 'https://github.com/pulls',
    renderRow(x, ctx) {
      const chips: RowChip[] = [
        ...(x.draft ? [{ text: 'Draft' }] : []),
        ...(x.checks ? [{ text: `Checks ${x.checks}`, icon: CHECK_ICON[x.checks] }] : []),
        ...(x.review ? [{ text: x.review }] : []),
        ...(x.labels || []).map((l) => ({ text: l })),
      ];
      return (
        <ConnRow
          key={x.id}
          url={x.url}
          title={x.title}
          onOpen={() => ctx.onOpen(x)}
          icon={
            x.avatar ? (
              <img
                src={x.avatar}
                alt=""
                width={26}
                height={26}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-[26px] w-[26px] rounded-full"
              />
            ) : (
              <GitPullRequest size={16} className={muted} />
            )
          }
          meta={dot([x.key, ctx.view === 'reviews' && x.author ? `by ${x.author}` : null, agoShort(x.at, ctx.now)])}
          chips={chips}
          actions={board(x, ctx)}
        />
      );
    },
  },
  notion: {
    key: 'notion',
    name: 'Notion',
    icon: NotebookText,
    views: [
      { id: 'recent', label: 'Recently edited' },
      { id: 'database', label: 'Database' },
    ],
    connect: {
      mode: 'key',
      origin: 'https://api.notion.com/*',
      where:
        'notion.so/my-integrations: a new internal integration. Then, in Notion, share pages with it (••• on a page, Connections)',
      url: 'https://www.notion.so/my-integrations',
      placeholder: 'ntn_… or secret_…',
    },
    reads: ['Reads only the pages you share with the integration', 'Never edits a page'],
    sealed: keyBullet,
    empty: {
      recent: 'No pages are shared with the integration yet. In Notion, ••• on a page, Connections, and add it.',
    },
    emptyFallback: 'Nothing here right now.',
    lead: 28,
    listCap: 460,
    renderRow(x, ctx) {
      return (
        <ConnRow
          key={x.id}
          url={x.url}
          title={x.title}
          onOpen={() => ctx.onOpen(x)}
          icon={x.icon ? <span className="text-[16px]">{x.icon}</span> : <NotebookText size={16} className={muted} />}
          meta={dot([x.state, x.who, x.due && `Due ${dayLabel(x.due)}`, `edited ${agoShort(x.at, ctx.now)}`])}
          actions={board(x, ctx)}
        />
      );
    },
  },
  gdocs: {
    key: 'gdocs',
    name: 'Google Docs',
    icon: FileText,
    views: [
      { id: 'recent', label: 'Recent' },
      { id: 'shared', label: 'Shared with you' },
    ],
    connect: { mode: 'google', hint: 'Jody finds the files that matter, and asks before changing any.' },
    reads: ['Lists your recent docs and the ones shared with you'],
    empty: { shared: 'No docs were shared with you lately.' },
    emptyFallback: 'Nothing here right now.',
    lead: 28,
    listCap: 460,
    renderRow(x, ctx) {
      const meta =
        ctx.view === 'shared'
          ? dot([x.from ? `Shared by ${x.from}` : x.owner && `From ${x.owner}`, agoShort(x.shared || x.at, ctx.now)])
          : dot([x.by ? `Edited by ${x.by}` : null, agoShort(x.at, ctx.now)]);
      return (
        <ConnRow
          key={x.id}
          url={x.url}
          title={x.title}
          onOpen={() => ctx.onOpen(x)}
          icon={<FileText size={16} className={muted} />}
          meta={meta}
        />
      );
    },
  },
  gsheets: {
    key: 'gsheets',
    name: 'Google Sheets',
    icon: Sheet,
    views: [
      { id: 'recent', label: 'Recent' },
      { id: 'shared', label: 'Shared with you' },
    ],
    connect: { mode: 'google', hint: 'Jody finds the files that matter, and asks before changing any.' },
    reads: ['Lists your spreadsheets; put one on the board as a table with key numbers and charts'],
    empty: { shared: 'No spreadsheets were shared with you lately.' },
    emptyFallback: 'Nothing here right now.',
    lead: 28,
    listCap: 460,
    renderRow(x, ctx) {
      return (
        <ConnRow
          key={x.id}
          url={x.url}
          title={x.title}
          onOpen={() => ctx.onOpen(x)}
          icon={<Sheet size={16} className={muted} />}
          meta={dot([x.by ? `Edited by ${x.by}` : x.from && `Shared by ${x.from}`, agoShort(x.at, ctx.now)])}
          actions={<MiniButton onClick={() => ctx.onAction(x, 'table')}>Put on board as a table</MiniButton>}
        />
      );
    },
  },
  teams: {
    key: 'teams',
    name: 'Teams',
    icon: MessagesSquare,
    views: [
      { id: 'important', label: 'Important' },
      { id: 'mentions', label: 'Mentions' },
      { id: 'all', label: 'All' },
    ],
    connect: {
      mode: 'oauth',
      provider: 'Microsoft',
      origins: ['https://login.microsoftonline.com/*', 'https://graph.microsoft.com/*'],
    },
    reads: [
      'Reads your Teams chats from the last week: what people asked you, and @mentions',
      'Never sends or changes anything in Teams',
      'Needs a work or school Microsoft account',
    ],
    sealed: 'Sign-in stays on this computer, sealed',
    empty: {
      important: 'Nothing waiting on you in Teams this week.',
      mentions: 'Nobody @mentioned you in Teams this week.',
      all: 'No Teams messages to you this week.',
    },
    emptyFallback: 'Nothing here right now.',
    lead: 28,
    listCap: 460,
    renderRow: (x, ctx) => <MessageRow key={x.id} row={x} ctx={ctx} />,
  },
} satisfies Record<string, ConnectorPreset>;

/** Keys of {@link CONNECTORS}. */
export type ConnectorKey = keyof typeof CONNECTORS;
