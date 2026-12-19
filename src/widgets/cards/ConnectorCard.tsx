import { forwardRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { ExternalLink, KeyRound, LogIn, MoreHorizontal, RotateCw } from 'lucide-react';
import { cx } from '../../internal/cx';
import { useControllable } from '../../internal/controllable';
import { Button } from '../../primitives/Button';
import { Skeleton } from '../../primitives/Skeleton';
import { Menu } from '../../overlays/Menu';
import type { MenuEntry } from '../../board/core/types';
import { ConnectorLogo } from '../../icons/connectors';
import { GoogleButton } from '../../icons/brand';
import { CONNECTORS, type ConnectorPreset, type ConnectorRow, type ConnectorRowCtx } from './connectorPresets';
import { useClock } from '../../internal/clock';

/** Where the connection stands. `connecting` is the busy state of the connect button. */
export type ConnectorStatus = 'checking' | 'preview' | 'unconfigured' | 'disconnected' | 'connecting' | 'connected';

/** A Notion database the user can pick for the Database view. */
export interface ConnectorDatabase {
  id: string;
  title: string;
  icon?: string;
}

/** Visible strings of the connector card. */
export interface ConnectorCardLabels {
  connected: string;
  notConnected: string;
  refresh: string;
  disconnect: string;
  menu: string;
  tryAgain: string;
  seeAll: string;
  loading: string;
  checking: (name: string) => string;
  preview: (name: string) => string;
  connect: (name: string) => string;
  checkingKey: string;
  signIn: (provider: string) => string;
  waiting: (provider: string) => string;
  keyLabel: string;
  keyField: (name: string) => string;
  allowDrive: string;
  askingGoogle: string;
  notSetUp: (name: string) => string;
  pickDatabase: string;
  noDatabases: string;
  changeDatabase: string;
  disconnectTitle: (name: string, mode: string) => string;
}

const DEFAULT_LABELS: ConnectorCardLabels = {
  connected: 'Connected',
  notConnected: 'Not connected',
  refresh: 'Refresh',
  disconnect: 'Disconnect',
  menu: 'More',
  tryAgain: 'Try again',
  seeAll: 'See all',
  loading: 'Loading',
  checking: (n) => `Checking ${n}…`,
  preview: (n) => `${n} works in the extension, not in this preview.`,
  connect: (n) => `Connect ${n}`,
  checkingKey: 'Checking…',
  signIn: (p) => `Sign in with ${p}`,
  waiting: (p) => `Waiting for ${p}…`,
  keyLabel: 'Paste a personal key from',
  keyField: (n) => `${n} personal key`,
  allowDrive: 'Allow Drive access',
  askingGoogle: 'Asking Google…',
  notSetUp: (n) => `${n} sign-in is not set up in this build yet.`,
  pickDatabase: 'Pick the database to show:',
  noDatabases:
    'No databases are shared with the integration yet. In Notion, open a database, ••• , Connections, and add it.',
  changeDatabase: 'Change database',
  disconnectTitle: (n, mode) =>
    mode === 'oauth' ? `Sign out of ${n} on this computer` : `Forget the ${n} key on this computer`,
};

export interface ConnectorCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'onChange'> {
  /** A preset key from `CONNECTORS`, or a preset object (the Slack card passes its own). */
  source: keyof typeof CONNECTORS | ConnectorPreset;
  /** Connection state. Defaults to `connected`. */
  status?: ConnectorStatus;
  /** Who is connected (name, org or login). Shown beside the green dot. */
  account?: string;
  /** Selected view (controlled). Defaults to the first view. */
  view?: string;
  /** Called when a tab is picked. */
  onViewChange?: (view: string) => void;
  /** Rows of the current view. `null` or `undefined` while loading the first time. */
  rows?: ConnectorRow[] | null;
  /** Total behind `rows`, for the "n of total" footer. */
  total?: number;
  /** Tab counts by view id, from the cache of each view. */
  counts?: Record<string, number | null | undefined>;
  /** The refresh icon spins. */
  refreshing?: boolean;
  /** Error from the last read. With rows it is ignored; without rows it replaces the list. */
  error?: string;
  /** Message under the connect form (a failed key, a denied permission). */
  connectError?: string;
  /** Extra line for `unconfigured` ("Add the Client ID to .env"). */
  setupHint?: string;
  /** Google connect: `false` shows the Google sign-in button, `true` the allow button, `null` waits. */
  googleSignedIn?: boolean | null;
  /** Notion Database view: the chosen database. */
  database?: { id: string; title: string };
  /** Notion Database view: the databases to pick from. */
  databases?: ConnectorDatabase[];
  /** Notion: a database was picked. */
  onPickDatabase?: (db: ConnectorDatabase) => void;
  /** Notion: go back to the picker. */
  onChangeDatabase?: () => void;
  /** Title override (the chosen database). */
  title?: ReactNode;
  /** Logo image URL. Without it, or when it fails, the preset icon is shown. */
  logoSrc?: string;
  /** The user set the height: the card fills it and the list scrolls inside. */
  sized?: boolean;
  /** Docked panel: no header, no chrome. */
  bare?: boolean;
  /** "Now" in epoch ms for the relative times (default: the current time). */
  now?: number;
  /** Count shown as a small badge after the title (Slack unread). */
  badge?: number;
  /** Passed to the row renderers as `ctx.extra`. */
  rowExtra?: unknown;
  /** Connect with Google, Microsoft or a button (not the key form). */
  onConnect?: () => void;
  /** A personal key was pasted and submitted. */
  onPasteKey?: (key: string) => void;
  /** Refresh pressed. */
  onRefresh?: () => void;
  /** A row (or "Open in ...") opened. */
  onOpen?: (row: ConnectorRow) => void;
  /** Disconnect pressed. */
  onDisconnect?: () => void;
  /** A row action: `board` or `table`. */
  onRowAction?: (row: ConnectorRow, action: string) => void;
  /** "See all" pressed. */
  onSeeAll?: (url: string | undefined) => void;
  /** Extra entries for the header menu (board menu entries: `run` is called on selection). The menu button shows only when there are some. */
  menu?: MenuEntry[];
  /** Slot at the bottom of the card. */
  footer?: ReactNode;
  /** Show only the header (the folded look). */
  collapsed?: boolean;
  /** Strings, English defaults. */
  labels?: Partial<ConnectorCardLabels>;
}

const BTN = '!h-[38px] !rounded-[10px] !px-4 !text-[14px] !font-semibold self-start';

/** Connect block per mode. */
function ConnectBlock({
  preset,
  status,
  connectError,
  setupHint,
  googleSignedIn,
  onConnect,
  onPasteKey,
  labels,
}: Pick<ConnectorCardProps, 'status' | 'connectError' | 'setupHint' | 'googleSignedIn' | 'onConnect' | 'onPasteKey'> & {
  preset: ConnectorPreset;
  labels: ConnectorCardLabels;
}) {
  const [key, setKey] = useState('');
  const busy = status === 'connecting';
  const c = preset.connect;
  const bullets = (
    <ul className="jk-conn-bullets">
      {preset.reads.map((r) => (
        <li key={r}>{r}</li>
      ))}
      {preset.sealed && <li>{preset.sealed}</li>}
    </ul>
  );
  if (c.mode === 'google') {
    return (
      <div className="jk-conn-block" data-nodrag data-jk-part="connect" data-mode="google">
        <p className="m-0 text-[13.5px] text-ink">{preset.reads[0]}.</p>
        {googleSignedIn === false ? (
          <GoogleButton onClick={onConnect} busy={busy} className="self-start" />
        ) : (
          <Button variant="primary" className={BTN} onClick={onConnect} disabled={busy || googleSignedIn == null}>
            {busy ? labels.askingGoogle : labels.allowDrive}
          </Button>
        )}
        {googleSignedIn && <small className="text-[12px] text-[color:var(--mute)]">{c.hint}</small>}
        {connectError && <p className="m-0 text-[12.5px] text-ink">{connectError}</p>}
      </div>
    );
  }
  if (c.mode === 'oauth') {
    return (
      <div className="jk-conn-block" data-nodrag data-jk-part="connect" data-mode="oauth">
        {bullets}
        {status === 'unconfigured' ? (
          <p className="m-0 text-[12.5px] text-[color:var(--mute)]">{labels.notSetUp(preset.name)}</p>
        ) : (
          <Button
            variant="primary"
            className={BTN}
            onClick={onConnect}
            disabled={busy}
            icon={<LogIn size={14} aria-hidden />}
          >
            {busy ? labels.waiting(c.provider) : labels.signIn(c.provider)}
          </Button>
        )}
        {connectError && <p className="m-0 text-[12.5px] text-ink">{connectError}</p>}
        {setupHint && <small className="text-[12px] text-[color:var(--mute)]">{setupHint}</small>}
      </div>
    );
  }
  if (c.mode === 'button') {
    return (
      <div className="jk-conn-block" data-nodrag data-jk-part="connect" data-mode="button">
        <p className="m-0 text-[14px]">{c.intro}</p>
        {bullets}
        <Button variant="primary" className={BTN} onClick={onConnect} disabled={busy}>
          {busy ? c.busyLabel : c.label}
        </Button>
        {connectError && <p className="m-0 text-[12.5px] text-ink">{connectError}</p>}
      </div>
    );
  }
  const submit = () => {
    if (key.trim() && !busy) onPasteKey?.(key.trim());
  };
  return (
    <div className="jk-conn-block" data-nodrag data-jk-part="connect" data-mode="key">
      {bullets}
      <label className="flex flex-col gap-1 text-[12.5px] text-[color:var(--mute)]">
        <span>
          {labels.keyLabel}{' '}
          <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-2">
            {c.where}
          </a>
        </span>
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          data-typing
          value={key}
          placeholder={c.placeholder}
          onChange={(e) => setKey(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') submit();
          }}
          aria-label={labels.keyField(preset.name)}
          className="jk-conn-field"
        />
      </label>
      {connectError && <p className="m-0 text-[12.5px] text-ink">{connectError}</p>}
      <Button
        variant="primary"
        className={BTN}
        onClick={submit}
        disabled={busy || !key.trim()}
        icon={<KeyRound size={14} aria-hidden />}
      >
        {busy ? labels.checkingKey : labels.connect(preset.name)}
      </Button>
    </div>
  );
}

/**
 * A connector card: header (logo, title, account, refresh, menu), view tabs, rows, footer, and the states not connected
 * (with the connect form of its source), connecting, loading, empty, error. From jody-app tasks/ConnCard.jsx; connect,
 * refresh and reading are callbacks, nothing here talks to a service.
 */
export const ConnectorCard = forwardRef<HTMLDivElement, ConnectorCardProps>(function ConnectorCard(
  {
    source,
    status = 'connected',
    account,
    view: viewProp,
    onViewChange,
    rows,
    total,
    counts,
    refreshing,
    error,
    connectError,
    setupHint,
    googleSignedIn = null,
    database,
    databases,
    onPickDatabase,
    onChangeDatabase,
    title,
    logoSrc,
    sized = false,
    bare = false,
    now,
    badge,
    rowExtra,
    onConnect,
    onPasteKey,
    onRefresh,
    onOpen,
    onDisconnect,
    onRowAction,
    onSeeAll,
    menu,
    footer,
    collapsed = false,
    labels: labelsProp,
    className,
    ...rest
  },
  ref,
) {
  const preset: ConnectorPreset = typeof source === 'string' ? CONNECTORS[source] : source;
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const [view, setView] = useControllable<string>({
    value: viewProp,
    defaultValue: preset.views[0]!.id,
    onChange: onViewChange,
  });
  const activeView = preset.views.some((v) => v.id === view) ? view : preset.views[0]!.id;
  const connected = status === 'connected';
  const readClock = useClock();
  const clock = now ?? readClock();
  const ctx: ConnectorRowCtx = {
    view: activeView,
    now: clock,
    onOpen: (r) => onOpen?.(r),
    onAction: (r, a) => onRowAction?.(r, a),
    extra: rowExtra,
    setView,
  };
  const all = rows ?? null;
  const shown = all ? (preset.rowsFor ? preset.rowsFor(all, activeView) : all) : null;
  const disconnectable = preset.alwaysDisconnect || preset.connect.mode === 'key' || preset.connect.mode === 'oauth';
  const countOf = (id: string) => (all && preset.countFor ? preset.countFor(all, id) : counts?.[id]);
  const showTabs = connected && (!preset.tabsWithRows || (all && all.length > 0));
  const pickingDatabase = preset.key === 'notion' && activeView === 'database' && !database && databases !== undefined;

  let body: ReactNode;
  if (status === 'checking')
    body = (
      <div className="jk-conn-text" data-jk-part="state" data-state="checking">
        {labels.checking(preset.name)}
      </div>
    );
  else if (status === 'preview')
    body = (
      <div className="jk-conn-text" data-jk-part="state" data-state="preview">
        {labels.preview(preset.name)}
      </div>
    );
  else if (status === 'unconfigured' && preset.connect.mode !== 'oauth')
    body = (
      <div className="jk-conn-block" data-jk-part="state" data-state="unconfigured">
        <p className="m-0 text-[14px]">{labels.notSetUp(preset.name)}</p>
        {setupHint && <small className="text-[12px] text-[color:var(--mute)]">{setupHint}</small>}
      </div>
    );
  else if (!connected)
    body = (
      <ConnectBlock
        preset={preset}
        status={status}
        connectError={connectError}
        setupHint={setupHint}
        googleSignedIn={googleSignedIn}
        onConnect={onConnect}
        onPasteKey={onPasteKey}
        labels={labels}
      />
    );
  else if (pickingDatabase)
    body =
      databases && databases.length > 0 ? (
        <div className="border-t border-[color:var(--pline)] px-4 py-3" data-nodrag data-jk-part="picker">
          <p className="m-0 mb-2 text-[13px] text-[color:var(--mute)]">{labels.pickDatabase}</p>
          <div className="flex flex-wrap gap-1.5">
            {databases.map((d) => (
              <button key={d.id} type="button" className="jk-mini focus-ring" onClick={() => onPickDatabase?.(d)}>
                {d.icon ? `${d.icon} ` : ''}
                {d.title}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="jk-conn-text" data-jk-part="state" data-state="empty">
          {labels.noDatabases}
        </div>
      );
  else if (error && !all)
    body = (
      <div className="jk-conn-block" data-nodrag data-jk-part="state" data-state="error" role="alert">
        <p className="m-0 text-[13.5px]">{error}</p>
        <button type="button" className="jk-mini focus-ring self-start" onClick={onRefresh}>
          {labels.tryAgain}
        </button>
      </div>
    );
  else if (!all)
    body = (
      <div
        className="flex flex-col gap-2.5 border-t border-[color:var(--pline)] px-4 py-3.5"
        role="status"
        aria-label={labels.loading}
        data-jk-part="state"
        data-state="loading"
      >
        {[78, 92, 64].map((w) => (
          <Skeleton key={w} height={14} width={`${w}%`} className="rounded-md" />
        ))}
      </div>
    );
  else if (preset.emptyAll && all.length === 0)
    body = (
      <div className="jk-conn-text" data-jk-part="state" data-state="empty">
        {preset.emptyAll}
      </div>
    );
  else if (shown && shown.length === 0) {
    const custom = preset.emptyFor?.(activeView, ctx);
    body = (
      <div className="jk-conn-text" data-jk-part="state" data-state="empty">
        {custom ?? preset.empty[activeView] ?? preset.emptyFallback}
      </div>
    );
  } else if (shown) {
    const items = shown.slice(0, 20);
    const bigger = (total ?? items.length) > items.length;
    const seeUrl = preset.seeAllUrl?.(items) ?? items[0]?.url;
    body = (
      <div
        className="jk-conn-list"
        data-sized={sized ? 'true' : 'false'}
        data-cap={preset.listCap === 460 ? undefined : String(preset.listCap)}
        data-scroll
        onWheel={(e) => !(e.ctrlKey || e.metaKey) && e.stopPropagation()}
      >
        {items.map((r) => preset.renderRow(r, ctx))}
        {bigger && (
          <div className="jk-conn-foot" data-jk-part="more">
            {items.length} of {total}.{' '}
            {items[0]?.url && (
              <button type="button" className="jk-conn-link" onClick={() => onSeeAll?.(seeUrl)}>
                {labels.seeAll} <ExternalLink size={11} aria-hidden />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const heading =
    title ?? (activeView === 'database' && database ? database.title : (preset.headerTitle ?? preset.name));
  const statusText = connected ? account || labels.connected : labels.notConnected;
  const menuItems = menu && menu.length > 0 ? menu : null;

  return (
    <div
      ref={ref}
      data-jk="connector-card"
      data-source={preset.key}
      data-status={status}
      data-sized={sized ? 'true' : 'false'}
      data-bare={bare ? 'true' : undefined}
      className={cx('jk-conn', className)}
      {...rest}
    >
      <h3 className="jk-conn-head" data-jk-part="header">
        <ConnectorLogo src={logoSrc} size={22} alt="" fallback={<preset.icon size={Math.round(22 * 0.62)} />} />
        <span className="jk-conn-title">{heading}</span>
        {badge ? (
          <span className="jk-conn-unread">
            {badge}
            <span className="sr-only"> unread</span>
          </span>
        ) : null}
        <small className="jk-conn-status">
          <i className="jk-conn-dot" data-on={connected ? 'true' : 'false'} />
          <span>{statusText}</span>
        </small>
        {connected && (
          <>
            <button
              type="button"
              data-nodrag
              className="jk-conn-iconbtn focus-ring"
              onClick={onRefresh}
              aria-label={labels.refresh}
              title={labels.refresh}
            >
              <RotateCw size={14} className={refreshing ? 'animate-spin' : ''} aria-hidden />
            </button>
            {disconnectable && onDisconnect && (
              <button
                type="button"
                data-nodrag
                className="jk-conn-textbtn focus-ring"
                onClick={onDisconnect}
                title={labels.disconnectTitle(preset.name, preset.connect.mode)}
              >
                {labels.disconnect}
              </button>
            )}
            {menuItems && (
              <Menu
                items={menuItems.map((m) => ({
                  id: m.id,
                  label: m.label,
                  kbd: m.shortcut,
                  danger: m.danger,
                  disabled: m.disabled,
                  onSelect: m.run,
                }))}
                aria-label={labels.menu}
                trigger={({ open: _o, ...p }) => {
                  void _o;
                  return (
                    <button
                      type="button"
                      data-nodrag
                      className="jk-conn-iconbtn focus-ring"
                      aria-label={labels.menu}
                      {...p}
                    >
                      <MoreHorizontal size={16} aria-hidden />
                    </button>
                  );
                }}
              />
            )}
          </>
        )}
      </h3>
      {collapsed
        ? null
        : showTabs && (
            <div role="tablist" className="jk-conn-tabs" data-jk-part="tabs">
              {preset.views.map((v) => {
                const n = countOf(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    aria-selected={activeView === v.id}
                    data-nodrag
                    className="jk-conn-tab focus-ring"
                    onClick={() => setView(v.id)}
                  >
                    {v.label}
                    {n != null && <small>{n}</small>}
                  </button>
                );
              })}
            </div>
          )}
      {!collapsed && connected && activeView === 'database' && database && (
        <div className="-mt-1 mb-1.5 px-4 text-[12px] text-[color:var(--mute)]" data-nodrag>
          <button type="button" className="jk-conn-link" onClick={onChangeDatabase}>
            {labels.changeDatabase}
          </button>
        </div>
      )}
      {collapsed ? null : body}
      {collapsed ? null : footer}
    </div>
  );
});
