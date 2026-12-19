import { AudioLines, FileText, Globe, Image, Link2, ListChecks, MessagesSquare, StickyNote } from 'lucide-react';
import type { Item, Op } from '../../board/core/types';
import { acceptKinds, card, PARITY_TABLE } from '../../board/core/model';
import { defineWidget, type AnyWidgetDef, type WidgetRenderProps } from '../../board/react/defs';
import { IconSlackMark } from '../../icons/connectors';
import { BriefCard, type BriefFilter, type BriefItem } from './BriefCard';
import { ConnectorCard, type ConnectorDatabase, type ConnectorStatus } from './ConnectorCard';
import { CONNECTORS, type ConnectorRow } from './connectorPresets';
import { useCardsHost } from './host';
import { ImageCard } from './ImageCard';
import { LinkCard, type LinkPreview, type LinkView } from './LinkCard';
import { NoteCard } from './NoteCard';
import { PageThumbCard, type PageThumbItem, type PageThumbStatus } from './PageThumbCard';
import { ResultCard, type ResultData, type ResultKind, type ResultState } from './ResultCard';
import { SlackCard } from './SlackCard';
import { VoiceCard } from './VoiceCard';
import {
  briefSample,
  connSample,
  imageSample,
  linkSample,
  noteSample,
  pagethumbSample,
  resultSample,
  slackSample,
  voiceSample,
} from './samples';

// ---------------------------------------------------------------------------------------------- data shapes

/** `item.data` of a brief card. */
export interface BriefData {
  title?: string;
  author?: string;
  timeLabel?: string;
  filters?: BriefFilter[];
  filter?: string;
  items?: BriefItem[];
  cta?: { label: string; toggledLabel?: string } | null;
  loading?: boolean;
  error?: string;
}
/** `item.data` of a connector card. */
export interface ConnData {
  source?: keyof typeof CONNECTORS;
  view?: string;
  status?: ConnectorStatus;
  account?: string;
  rows?: ConnectorRow[] | null;
  total?: number;
  counts?: Record<string, number>;
  error?: string;
  connectError?: string;
  database?: { id: string; title: string };
  databases?: ConnectorDatabase[];
  refreshing?: boolean;
  logoSrc?: string;
  googleSignedIn?: boolean | null;
}
/** `item.data` of a note card. */
export interface NoteData {
  title?: string;
  text?: string;
}
/** `item.data` of a result card. */
export interface ResultItemData {
  kind?: ResultKind;
  state?: ResultState;
  data?: ResultData;
  summary?: string;
  updated?: number;
}
/** `item.data` of a link card. */
export interface LinkData {
  url?: string;
  title?: string;
  preview?: LinkPreview;
  loading?: boolean;
  view?: LinkView;
}
/** `item.data` of an image card. */
export interface ImageData {
  src?: string;
  label?: string;
}
/** `item.data` of a voice card. */
export interface VoiceData {
  dur?: string;
  text?: string;
  seed?: number;
}
/** `item.data` of a page thumbnail card. */
export interface PageThumbData {
  title?: string;
  badge?: string;
  items?: PageThumbItem[];
  status?: PageThumbStatus;
}

const d = <T,>(item: Item): T => (item.data ?? {}) as T;

// ---------------------------------------------------------------------------------------------- brief

const DEFAULT_FILTERS: BriefFilter[] = [
  { key: 'all', label: 'All' },
  { key: 'email', label: 'Email' },
  { key: 'calendar', label: 'Calendar' },
];

/** The rows the legacy `testcard` item always showed (invented names). */
export const LEGACY_BRIEF_ITEMS: BriefItem[] = [
  { id: 'budget', title: 'Budget sign-off', meta: 'From Maya · Finance', kind: 'email', action: 'Approve' },
  { id: 'investor', title: 'Investor update draft', meta: 'Ready for review', kind: 'email', action: 'Open' },
  { id: 'clash', title: 'Thursday 1:1 clash', meta: 'Two meetings at 3pm', kind: 'calendar', action: 'Fix' },
];

function BriefRender({ item, api }: WidgetRenderProps) {
  const host = useCardsHost().brief;
  const data = d<BriefData>(item);
  const legacy = item.type === 'testcard' && !data.items;
  const items = data.items ?? (legacy ? LEGACY_BRIEF_ITEMS : []);
  const cta =
    data.cta === undefined ? { label: 'Start my brief', toggledLabel: legacy ? 'Brief started' : undefined } : data.cta;
  return (
    <BriefCard
      title={data.title}
      author={data.author}
      timeLabel={data.timeLabel ?? (legacy ? 'Today · 9:41' : undefined)}
      filters={data.filters ?? DEFAULT_FILTERS}
      filter={data.filter}
      onFilterChange={(filter) => api.update({ filter }, { label: 'Filter', undo: 'none' })}
      items={items}
      onAction={(row) => {
        api.update({ items: items.map((r) => (r.id === row.id ? { ...r, done: true } : r)) }, { label: 'Mark done' });
        host?.onAction?.(item, row);
      }}
      onSeeAll={() => host?.onSeeAll?.(item)}
      cta={cta ? { ...cta, onClick: () => host?.onCta?.(item) } : null}
      folded={api.folded}
      onFoldChange={() => api.toggleFold()}
      loading={data.loading}
      error={data.error}
      onRetry={() => host?.onCta?.(item)}
    />
  );
}

/** Dropping notes on a brief card appends a row for each and removes the note from the board. */
const briefDrop = acceptKinds(
  ['note'],
  (dragged, _at, ctx) => {
    const target = ctx.target;
    const items = [...(((target.data as BriefData).items ?? []) as BriefItem[])];
    const ops: Op[] = [];
    for (const n of dragged) {
      const nd = n.data as NoteData;
      const first = String(nd.text ?? '')
        .split('\n')[0]!
        .slice(0, 80);
      items.push({ id: n.id, title: first || 'Note', meta: nd.title ?? 'From a note', kind: 'note', action: 'Open' });
      ops.push({ op: 'remove', id: n.id });
    }
    return [{ op: 'patch', id: target.id, set: {}, data: { items } }, ...ops];
  },
  { label: 'Add to the brief' },
);

const briefCaps = () =>
  card({
    min: { w: 260, h: 300 },
    drop: briefDrop,
    corner: { radius: 28 },
  });

const BRIEF_BASE = {
  title: 'Brief',
  icon: ListChecks,
  category: 'jody',
  render: BriefRender,
  caps: briefCaps,
  create: (at: { x: number; y: number }) => ({ x: at.x, y: at.y, w: 340, h: 440, data: { items: [] } }),
} as const;

// ---------------------------------------------------------------------------------------------- connectors

function ConnRender({ item, api }: WidgetRenderProps) {
  const host = useCardsHost().connector;
  const data = d<ConnData>(item);
  return (
    <ConnectorCard
      source={data.source && CONNECTORS[data.source] ? data.source : 'linear'}
      status={data.status}
      account={data.account}
      view={data.view}
      onViewChange={(view) => api.update({ view }, { label: 'Change view', undo: 'none' })}
      rows={data.rows}
      total={data.total}
      counts={data.counts}
      refreshing={data.refreshing}
      error={data.error}
      connectError={data.connectError}
      database={data.database}
      databases={data.databases}
      onPickDatabase={(db) => api.update({ database: { id: db.id, title: db.title }, databases: undefined })}
      onChangeDatabase={() => api.update({ database: undefined })}
      logoSrc={data.logoSrc}
      googleSignedIn={data.googleSignedIn}
      sized={!!item.sized?.h}
      onConnect={() => host?.onConnect?.(item)}
      onPasteKey={(k) => host?.onPasteKey?.(item, k)}
      onRefresh={() => host?.onRefresh?.(item)}
      onOpen={(r) => host?.onOpen?.(item, r)}
      onDisconnect={() => host?.onDisconnect?.(item)}
      onRowAction={(r, a) => host?.onRowAction?.(item, r, a)}
      onSeeAll={(u) => host?.onSeeAll?.(item, u)}
    />
  );
}

function SlackRender({ item, api }: WidgetRenderProps) {
  const host = useCardsHost().connector;
  const data = d<ConnData>(item);
  return (
    <SlackCard
      status={data.status}
      account={data.account}
      view={data.view}
      onViewChange={(view) => api.update({ view }, { label: 'Change tab', undo: 'none' })}
      rows={data.rows}
      refreshing={data.refreshing}
      error={data.error}
      connectError={data.connectError}
      logoSrc={data.logoSrc}
      sized={!!item.sized?.h}
      onConnect={() => host?.onConnect?.(item)}
      onRefresh={() => host?.onRefresh?.(item)}
      onOpen={(r) => host?.onOpen?.(item, r)}
      onDisconnect={() => host?.onDisconnect?.(item)}
      onRowAction={(r, a) => host?.onRowAction?.(item, r, a)}
      onDraft={(r, cur) => host?.onDraft?.(item, r, cur)}
      onSend={(r, t) => host?.onSend?.(item, r, t)}
    />
  );
}

// ---------------------------------------------------------------------------------------------- task cards

function NoteRender({ item }: WidgetRenderProps) {
  const data = d<NoteData>(item);
  return <NoteCard title={data.title} text={data.text ?? ''} />;
}

function ResultRender({ item }: WidgetRenderProps) {
  const host = useCardsHost().result;
  const data = d<ResultItemData>(item);
  return (
    <ResultCard
      kind={data.kind ?? 'options'}
      state={data.state}
      data={data.data}
      summary={data.summary}
      updated={data.updated}
      actions={host?.actions?.(item)}
      footer={host?.footer?.(item)}
    />
  );
}

function LinkRender({ item, api }: WidgetRenderProps) {
  const host = useCardsHost().link;
  const data = d<LinkData>(item);
  return (
    <LinkCard
      url={data.url}
      title={data.title}
      preview={data.preview}
      loading={data.loading}
      view={data.view}
      editing={api.editing}
      onCommit={(url) => {
        api.update({ url: /^[a-z]+:\/\//i.test(url) ? url : `https://${url}` }, { label: 'Set link' });
        api.setEditing(false);
      }}
      onOpen={(url, e) => host?.onOpen?.(item, url, e)}
      onShowPreview={host?.onShowPreview ? () => host.onShowPreview?.(item) : undefined}
    />
  );
}

function ImageRender({ item }: WidgetRenderProps) {
  const data = d<ImageData>(item);
  return <ImageCard src={data.src} label={data.label} />;
}

function VoiceRender({ item }: WidgetRenderProps) {
  const data = d<VoiceData>(item);
  return <VoiceCard duration={data.dur ?? '0:00'} text={data.text} seed={data.seed} />;
}

function PageThumbRender({ item }: WidgetRenderProps) {
  const host = useCardsHost().page;
  const data = d<PageThumbData>(item);
  return (
    <PageThumbCard
      title={data.title ?? 'Page'}
      badge={data.badge}
      items={data.items}
      status={data.status}
      width={Math.max(200, item.w - 18)}
      onOpen={() => host?.onOpen?.(item)}
    />
  );
}

// ---------------------------------------------------------------------------------------------- the list

/** Capabilities under the parity profile. A missing table row falls back to move only. */
const parity = (type: string) => PARITY_TABLE[type] ?? { move: true };

/** Board declarations for the card widgets: brief (and its legacy alias testcard), conn, slack, note, result, link, image, voice, pagethumb. */
/** A widget declaration with its seeded sample data (`item.data`). */
export type CardWidgetDef = AnyWidgetDef & {
  sample: (seed?: number | string, now?: number) => Record<string, unknown>;
};

const defs: AnyWidgetDef[] = [
  defineWidget({ ...BRIEF_BASE, type: 'brief', title: 'Brief', parityCaps: parity('testcard') }),
  defineWidget({ ...BRIEF_BASE, type: 'testcard', title: 'Test card (legacy brief)', parityCaps: parity('testcard') }),
  defineWidget({
    type: 'conn',
    title: 'Connector',
    icon: MessagesSquare,
    category: 'connectors',
    render: ConnRender,
    caps: card({ min: { w: 300, h: 160 }, resize: { autoHeight: true }, dock: { width: 360 }, corner: { radius: 24 } }),
    create: (at) => ({ x: at.x, y: at.y, w: 380, h: 300, data: { source: 'linear', status: 'disconnected' } }),
    parityCaps: parity('conn'),
  }),
  defineWidget({
    type: 'slack',
    title: 'Slack mentions',
    icon: IconSlackMark,
    category: 'connectors',
    render: SlackRender,
    caps: card({ min: { w: 300, h: 160 }, resize: { autoHeight: true }, dock: { width: 360 }, corner: { radius: 24 } }),
    create: (at) => ({ x: at.x, y: at.y, w: 380, h: 300, data: { status: 'disconnected' } }),
    parityCaps: parity('slack'),
  }),
  defineWidget({
    type: 'note',
    title: 'Note',
    icon: StickyNote,
    category: 'notes',
    render: NoteRender,
    caps: card({ min: { w: 200, h: 80 }, resize: { autoHeight: true }, corner: { radius: 20 } }),
    kinds: () => ['card', 'note'],
    create: (at) => ({ x: at.x, y: at.y, w: 280, h: 120, data: { text: '' } }),
    parityCaps: parity('note'),
  }),
  defineWidget({
    type: 'result',
    title: 'Task result',
    icon: FileText,
    category: 'jody',
    render: ResultRender,
    caps: card({ min: { w: 320, h: 120 }, resize: { autoHeight: true }, corner: { radius: 20 } }),
    create: (at) => ({ x: at.x, y: at.y, w: 440, h: 260, data: { kind: 'options', state: 'loading' } }),
    parityCaps: parity('result'),
  }),
  defineWidget({
    type: 'link',
    title: 'Link',
    icon: Link2,
    category: 'media',
    render: LinkRender,
    caps: card({ min: { w: 240, h: 72 }, resize: { autoHeight: true }, corner: { radius: 40 } }),
    kinds: () => ['card', 'link'],
    create: (at) => ({ x: at.x, y: at.y, w: 320, h: 330, data: {} }),
    parityCaps: parity('link'),
  }),
  defineWidget({
    type: 'image',
    title: 'Image',
    icon: Image,
    category: 'media',
    render: ImageRender,
    caps: card({ min: { w: 120, h: 80 }, resize: { aspect: 'keep' }, corner: { radius: 20 } }),
    kinds: () => ['card', 'image', 'media'],
    create: (at) => ({ x: at.x, y: at.y, w: 320, h: 240, data: {} }),
    parityCaps: parity('image'),
  }),
  defineWidget({
    type: 'voice',
    title: 'Voice note',
    icon: AudioLines,
    category: 'media',
    render: VoiceRender,
    caps: card({ min: { w: 240, h: 100 }, resize: { autoHeight: true }, corner: { radius: 20 } }),
    create: (at) => ({ x: at.x, y: at.y, w: 320, h: 130, data: { dur: '0:00' } }),
    parityCaps: parity('voice'),
  }),
  defineWidget({
    type: 'pagethumb',
    title: 'Page preview',
    icon: Globe,
    category: 'widgets',
    render: PageThumbRender,
    caps: card({ min: { w: 280, h: 260 }, resize: { autoHeight: true }, corner: { radius: 24 } }),
    create: (at) => ({ x: at.x, y: at.y, w: 360, h: 270, data: { status: 'loading' } }),
    parityCaps: parity('pagethumb'),
  }),
];

const SAMPLES: Record<string, (seed?: number | string, now?: number) => object> = {
  brief: (s) => briefSample(s),
  testcard: (s) => briefSample(s),
  conn: (s, now) => connSample(s, 'linear', now),
  slack: (s, now) => slackSample(s, now),
  note: (s) => noteSample(s),
  result: (s) => resultSample(s),
  link: (s) => linkSample(s),
  image: () => imageSample(),
  voice: (s) => voiceSample(s),
  pagethumb: (s) => pagethumbSample(s),
};

/**
 * The card widget declarations, each with `sample(seed, now)`: seeded `item.data` for the master board. Row times
 * are `now` minus a seeded offset (default CARD_SAMPLE_NOW); render them under a ClockProvider with the same `now`.
 */
export const cardWidgets: CardWidgetDef[] = defs.map((def) =>
  Object.assign(def, {
    sample: (seed: number | string = 1, now?: number) =>
      ({ ...SAMPLES[def.type]!(seed, now) }) as Record<string, unknown>,
  }),
);
