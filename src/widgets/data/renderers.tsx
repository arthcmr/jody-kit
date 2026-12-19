// Renderer registry (port of jody-app widgets/registry.js and the data reads in renderers/index.jsx). Each renderer
// maps a recipe's `{ view, ai }` data onto one presentational widget and reports what the user does through
// `onAction`. The registry is a frozen map; pass `renderers` to WidgetView to add or replace one (no global state).
import { type ComponentType } from 'react';
import type { CardFrameState } from './cardFrameContext';
import type { CardFrameStateLabels } from './CardFrameStates';
import { widgetAction, type WidgetActionHandler } from './actions';
import { safeUrl, type TimeFormatOptions } from './format';
import type { RendererName } from './recipe';
import { Timeline, type TimelineEvent } from './Timeline';
import { Meetings, type MeetingEvent } from './Meetings';
import { Inbox, type InboxAccount, type InboxThread } from './Inbox';
import { Brief } from './Brief';
import { Checklist, type ChecklistItem } from './Checklist';
import { ListWidget, type ListWidgetItem } from './ListWidget';
import { NoteWidget } from './NoteWidget';
import { LinksWidget, type LinksWidgetLink } from './LinksWidget';
import { Kpi } from './Kpi';
import { ProgressWidget, type ProgressRow } from './ProgressWidget';
import { TableWidget, type TableWidgetRow } from './TableWidget';
import { FilesWidget, filesEntriesOf, type DriveFile, type FilesEntry, type FilesView } from './FilesWidget';

/** `widget_data.data`: the deterministic `view` and the model's `ai` output; `missing` and `reason` when disconnected. */
export interface WidgetData {
  view?: Record<string, unknown> | null;
  ai?: Record<string, unknown> | null;
  /** Connector that is not connected (`gmail`, `gcal`, `gdrive`). */
  missing?: string;
  /** What Google said when access failed. */
  reason?: string;
  [key: string]: unknown;
}

/** Fields the widget record itself keeps (files view and lists, rows added by drops). */
export interface WidgetLocal {
  id?: string;
  /** Files view. */
  view?: FilesView;
  /** Files you added (newest first). */
  added?: FilesEntry[];
  /** Drive file ids taken out. */
  hidden?: string[];
  /** Checklist or list rows added on the board (dropped notes). */
  items?: Array<ChecklistItem | ListWidgetItem>;
  /** Links added on the board. */
  links?: LinksWidgetLink[];
}

/** Props every renderer takes. */
export interface RendererProps extends TimeFormatOptions {
  data?: WidgetData | null;
  widget?: WidgetLocal;
  /** Body state, when the renderer draws it itself. */
  state?: CardFrameState;
  stateLabels?: CardFrameStateLabels;
  onAction: WidgetActionHandler;
  /** Current time in ms. */
  now?: number;
  /** Makes the checklist toggleable. */
  interactive?: boolean;
  /** Empty copy from the recipe. */
  emptyText?: string;
}

/** A renderer component. */
export type WidgetRenderer = ComponentType<RendererProps>;

type Obj = Record<string, unknown>;
const view = (d?: WidgetData | null): Obj => (d?.view as Obj) || {};
const ai = (d?: WidgetData | null): Obj | null => (d?.ai as Obj) || null;
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const strMap = (v: unknown): Record<string, string> =>
  v && typeof v === 'object' ? (v as Record<string, string>) : {};

const opener = (onAction: WidgetActionHandler) => (url: string) => {
  const u = safeUrl(url);
  if (u) onAction(widgetAction('open', { url: u }));
};

const TimelineR: WidgetRenderer = ({ data, state, stateLabels, now, locale, timeZone, emptyText }) => (
  <Timeline
    events={arr<TimelineEvent>(view(data).events)}
    state={state}
    stateLabels={stateLabels}
    now={now}
    locale={locale}
    timeZone={timeZone}
    labels={emptyText ? { empty: emptyText } : undefined}
  />
);

const MeetingsR: WidgetRenderer = ({ data, state, stateLabels, now, locale, timeZone, onAction, emptyText }) => (
  <Meetings
    events={arr<MeetingEvent>(view(data).events)}
    preps={strMap(ai(data)?.sections)}
    state={state}
    stateLabels={stateLabels}
    now={now}
    locale={locale}
    timeZone={timeZone}
    onJoin={opener(onAction)}
    labels={emptyText ? { empty: emptyText } : undefined}
  />
);

const InboxR: WidgetRenderer = ({ data, state, stateLabels, now, locale, timeZone, onAction, emptyText }) => {
  const accounts = arr<InboxAccount>(view(data).accounts);
  return (
    <Inbox
      threads={arr<InboxThread>(view(data).threads)}
      accounts={accounts.length ? accounts : undefined}
      onAddAccount={() => onAction(widgetAction('addAccount', undefined))}
      onReconnect={(account) => onAction(widgetAction('reconnect', { account }))}
      tags={strMap(ai(data)?.sections)}
      state={state}
      stateLabels={stateLabels}
      now={now}
      locale={locale}
      timeZone={timeZone}
      onOpen={(t) => t.url && opener(onAction)(t.url)}
      onPutOnBoard={(thread) => onAction(widgetAction('putOnBoard', { thread }))}
      onReplyWithJody={(thread) => onAction(widgetAction('replyWithJody', { thread }))}
      labels={emptyText ? { empty: emptyText } : undefined}
    />
  );
};

const BriefR: WidgetRenderer = ({ data, state, stateLabels, onAction, emptyText }) => {
  const a = ai(data);
  const v = view(data);
  const aBullets = arr<string>(a?.bullets);
  return (
    <Brief
      headline={(a?.headline as string) || (v.headline as string) || undefined}
      bullets={aBullets.length ? aBullets : arr<string>(v.bullets)}
      body={(a?.body as string) || undefined}
      ask={(a?.ask as string) || (v.ask as string) || null}
      link={(v.link as string) || null}
      state={state}
      stateLabels={stateLabels}
      onOpen={opener(onAction)}
      onAsk={(text) => onAction(widgetAction('ask', { text }))}
      labels={emptyText ? { empty: emptyText } : undefined}
    />
  );
};

const ChecklistR: WidgetRenderer = ({ data, widget, state, stateLabels, onAction, interactive }) => (
  <Checklist
    items={[...arr<ChecklistItem>(view(data).items), ...((widget?.items as ChecklistItem[] | undefined) || [])]}
    state={state}
    stateLabels={stateLabels}
    onToggle={interactive ? (id, done) => onAction(widgetAction('toggle', { id, done })) : undefined}
  />
);

const ListR: WidgetRenderer = ({ data, widget, state, stateLabels, onAction, emptyText }) => {
  const fromView = view(data).items;
  const base = Array.isArray(fromView)
    ? (fromView as ListWidgetItem[])
    : arr<string>(ai(data)?.bullets).map((b, i): ListWidgetItem => ({ id: String(i), title: b }));
  return (
    <ListWidget
      items={[...base, ...((widget?.items as ListWidgetItem[] | undefined) || [])]}
      state={state}
      stateLabels={stateLabels}
      onOpen={opener(onAction)}
      labels={emptyText ? { empty: emptyText } : undefined}
    />
  );
};

const NoteR: WidgetRenderer = ({ data, state, stateLabels, onAction, emptyText }) => (
  <NoteWidget
    text={(ai(data)?.body as string) || (view(data).text as string) || undefined}
    state={state}
    stateLabels={stateLabels}
    onOpen={opener(onAction)}
    labels={emptyText ? { empty: emptyText } : undefined}
  />
);

const LinksR: WidgetRenderer = ({ data, widget, state, stateLabels, onAction, emptyText }) => {
  const v = view(data).links;
  const base = Array.isArray(v) ? (v as LinksWidgetLink[]) : arr<LinksWidgetLink>(ai(data)?.links);
  return (
    <LinksWidget
      links={[...base, ...(widget?.links || [])]}
      state={state}
      stateLabels={stateLabels}
      onOpen={opener(onAction)}
      labels={emptyText ? { empty: emptyText } : undefined}
    />
  );
};

const KpiR: WidgetRenderer = ({ data, state, stateLabels, emptyText }) => {
  const k = ((ai(data)?.kpi || view(data).kpi || {}) as Obj) ?? {};
  return (
    <Kpi
      value={k.value as string | number | undefined}
      label={k.label as string | undefined}
      delta={k.delta as string | undefined}
      spark={Array.isArray(k.spark) ? (k.spark as number[]) : undefined}
      state={state}
      stateLabels={stateLabels}
      labels={emptyText ? { empty: emptyText } : undefined}
    />
  );
};

const ProgressR: WidgetRenderer = ({ data, state, stateLabels, emptyText }) => {
  const a = ai(data)?.rows;
  return (
    <ProgressWidget
      rows={Array.isArray(a) ? (a as ProgressRow[]) : arr<ProgressRow>(view(data).rows)}
      state={state}
      stateLabels={stateLabels}
      labels={emptyText ? { empty: emptyText } : undefined}
    />
  );
};

const TableR: WidgetRenderer = ({ data, state, stateLabels, emptyText }) => {
  const t =
    ((ai(data)?.table || view(data).table || null) as { columns?: unknown[]; rows?: TableWidgetRow[] } | null) ?? null;
  return (
    <TableWidget
      columns={t?.columns}
      rows={t?.rows || []}
      state={state}
      stateLabels={stateLabels}
      labels={emptyText ? { empty: emptyText } : undefined}
    />
  );
};

const FilesR: WidgetRenderer = ({ data, widget, state, stateLabels, now, locale, timeZone, onAction }) => (
  <FilesWidget
    entries={filesEntriesOf({ added: widget?.added, hidden: widget?.hidden, files: arr<DriveFile>(view(data).files) })}
    view={widget?.view || 'summary'}
    onViewChange={(v) => onAction(widgetAction('view', { view: v }))}
    onOpen={(entry, ev) => onAction(widgetAction('openFile', { entry, split: ev.metaKey || ev.ctrlKey }))}
    onDropFiles={(files) => onAction(widgetAction('dropFiles', { files }))}
    widgetId={widget?.id}
    state={state}
    stateLabels={stateLabels}
    now={now}
    locale={locale}
    timeZone={timeZone}
  />
);

/** The 12 renderers by recipe name (renderers/index.jsx:194 ALL). */
export const WIDGET_RENDERERS: Readonly<Record<RendererName, WidgetRenderer>> = Object.freeze({
  timeline: TimelineR,
  meetings: MeetingsR,
  inbox: InboxR,
  files: FilesR,
  brief: BriefR,
  checklist: ChecklistR,
  list: ListR,
  note: NoteR,
  links: LinksR,
  kpi: KpiR,
  progress: ProgressR,
  table: TableR,
});

/** The renderer for a name, from `overrides` first, or undefined when unknown. */
export function getRenderer(
  name: string | undefined,
  overrides?: Partial<Record<string, WidgetRenderer>>,
): WidgetRenderer | undefined {
  if (!name) return undefined;
  return overrides?.[name] ?? (WIDGET_RENDERERS as Record<string, WidgetRenderer>)[name];
}

export interface UnknownRendererLabels {
  /** Default "Update Jody to see this widget". */
  title?: string;
  /** Default "This one needs a newer version of the extension." */
  body?: string;
}

/** Shown for a renderer this build does not know (registry.js:25-32). */
export function UnknownRenderer({
  renderer,
  labels,
}: {
  /** The unknown name. */ renderer?: string;
  /** Copy. */ labels?: UnknownRendererLabels;
}) {
  return (
    <div
      data-unknown-renderer={renderer || ''}
      className="flex h-full flex-col items-center justify-center gap-1 px-4 text-center"
    >
      <div className="text-[13px] font-medium text-ink-2">{labels?.title ?? 'Update Jody to see this widget'}</div>
      <div className="text-[12px] text-ink-3">{labels?.body ?? 'This one needs a newer version of the extension.'}</div>
    </div>
  );
}
