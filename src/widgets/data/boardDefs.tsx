// Board declarations for the data widgets: one `widget` item type whose `data.kind` names the renderer. The render
// adapter maps ItemApi onto WidgetView; capabilities come from the `card` preset, drops per kind.
import { useContext } from 'react';
import { LayoutDashboard } from 'lucide-react';
import { acceptKinds, card, parityCapsFor } from '../../board/core/model/registry';
import { filesDropTarget } from '../../board/core/drop/convert';
import type { Capabilities, DropTarget, Item, ItemApi, Op } from '../../board/core/types';
import { defineWidget, type BoardWidgetDef, type WidgetRenderProps } from '../../board/react/defs';
import { BoardContext } from '../../board/react/context';
import type { CardFrameState } from './cardFrameContext';
import type { ChecklistItem } from './Checklist';
import type { FilesEntry, FilesView } from './FilesWidget';
import type { ListWidgetItem } from './ListWidget';
import type { LinksWidgetLink } from './LinksWidget';
import type { WidgetAction } from './actions';
import { RENDERER_NAMES, type RendererName, type WidgetRecipe } from './recipe';
import { SAMPLE_SIZE, sampleWidgetData } from './samples';
import type { WidgetData, WidgetRenderer } from './renderers';
import type { WidgetLogoSources } from './sources';
import { WidgetView, type WidgetStatus, type WidgetViewTab } from './WidgetView';
import { createTableVizWidgets, type TableVizOptions } from './tableVizDefs';
import { useClock } from '../../internal/clock';

/** The members of the tab group `item` belongs to, in tab order (empty outside a board or without tabs). */
function useTabGroup(item: DataWidgetItem): DataWidgetItem[] {
  const ctl = useContext(BoardContext);
  const host = item.tab?.host;
  if (!ctl || !host) return [];
  const store = ctl.rt.store;
  return store
    .getOrder()
    .map((id) => store.getItem(id) as DataWidgetItem | undefined)
    .filter((it): it is DataWidgetItem => !!it && it.tab?.host === host)
    .sort((a, b) => a.tab!.index - b.tab!.index);
}

/** `item.data` of a `widget` item. */
export interface DataWidgetData extends Record<string, unknown> {
  /** Renderer name (one of the 12, or an app renderer passed in `renderers`). */
  kind?: RendererName | (string & {});
  /** Title when the recipe has no name. */
  title?: string;
  recipe?: Partial<WidgetRecipe> | null;
  /** `widget_data.data`. */
  data?: WidgetData | null;
  /** `widget_data.status`. */
  status?: WidgetStatus;
  /** `widget_data.data_at`. */
  dataAt?: number;
  /** Explicit frame state; wins over `status`. */
  state?: CardFrameState;
  /** Refreshing. */
  busy?: boolean;
  /** Files view. */
  view?: FilesView;
  /** Files added (newest first). */
  added?: FilesEntry[];
  /** Drive files taken out. */
  hidden?: string[];
  /** Checklist and list rows added on the board. */
  items?: Array<ChecklistItem | ListWidgetItem>;
  /** Links added on the board. */
  links?: LinksWidgetLink[];
}

/** A data widget on the board. */
export type DataWidgetItem = Item<DataWidgetData>;

export interface DataWidgetOptions extends TableVizOptions {
  /** Host actions (refresh, open, ask, settings, connect, details). Dock and float are done by the board, then reported here. */
  onAction?: (action: WidgetAction, api: ItemApi<DataWidgetItem>) => void;
  /** New row ids for dropped cards (and new table rows and columns). Default a random id. */
  newId?: () => string;
  /** Clock for relative times and new file rows. Default `Date.now`. */
  now?: () => number;
  /** Time zone for clock times (jody-app shows the browser's). */
  timeZone?: string;
  /** Locale for times. */
  locale?: string;
  /** Checklist rows toggle. Default true. */
  interactive?: boolean;
  /** Brand image URLs. */
  logos?: WidgetLogoSources;
  /** Extra renderers by name. */
  renderers?: Partial<Record<string, WidgetRenderer>>;
}

const randomId = () => `w${Math.random().toString(36).slice(2, 10)}`;

/** Text of a dropped note (sticky `text`, else `title` or `label`). */
const noteText = (it: Item): string => {
  const d = (it.data || {}) as Record<string, unknown>;
  return String(d.text ?? d.title ?? d.label ?? '').trim();
};

/** Notes dropped on a checklist or list become rows at the end, and leave the board. */
export function notesToRowsOps(target: Item, notes: Item[], kind: 'checklist' | 'list', newId: () => string): Op[] {
  const have = (((target.data as DataWidgetData).items || []) as Array<ChecklistItem | ListWidgetItem>).slice();
  const gone: string[] = [];
  for (const n of notes) {
    const text = noteText(n);
    if (!text) continue;
    have.push(kind === 'checklist' ? { id: newId(), label: text, done: false } : { id: newId(), title: text });
    gone.push(n.id);
  }
  if (!gone.length) return [];
  return [
    { op: 'patch', id: target.id, set: {}, data: { items: have } },
    ...gone.map((id): Op => ({ op: 'remove', id })),
  ];
}

/** Link cards dropped on a links widget become rows at the end, and leave the board. */
export function linksToRowsOps(target: Item, cards: Item[], newId: () => string): Op[] {
  const have = (((target.data as DataWidgetData).links || []) as LinksWidgetLink[]).slice();
  const gone: string[] = [];
  for (const c of cards) {
    const d = (c.data || {}) as { url?: string; title?: string; titleSet?: boolean; og?: { title?: string } | null };
    if (!d.url) continue;
    have.push({ id: newId(), url: d.url, title: (d.titleSet ? d.title : d.og?.title || d.title) || undefined });
    gone.push(c.id);
  }
  if (!gone.length) return [];
  return [
    { op: 'patch', id: target.id, set: {}, data: { links: have } },
    ...gone.map((id): Op => ({ op: 'remove', id })),
  ];
}

/** The drop target for a widget kind: Files take link and media cards, checklist and list take notes, links take links. */
export function dataWidgetDrop(
  kind: string,
  newId: () => string = randomId,
  now: () => number = Date.now,
): DropTarget | undefined {
  if (kind === 'files') return filesDropTarget(newId, now, { label: 'Add to files' });
  if (kind === 'checklist' || kind === 'list')
    return acceptKinds(['note'], (dragged, _at, ctx) => notesToRowsOps(ctx.target, dragged, kind, newId), {
      label: 'Add as rows',
    });
  if (kind === 'links')
    return acceptKinds(['link'], (dragged, _at, ctx) => linksToRowsOps(ctx.target, dragged, newId), {
      label: 'Add links',
    });
  return undefined;
}

/** The unified capabilities of a data widget: the card preset at 220 by 140, fold to its header, any number of tabs. */
export function dataWidgetCaps(item: DataWidgetItem, newId?: () => string, now?: () => number): Capabilities {
  const drop = dataWidgetDrop(kindOfItem(item), newId, now);
  return {
    ...card({ min: { w: 220, h: 140 } }),
    // the 56 px header plus its 1 px borders
    fold: { height: 58, look: 'header' },
    // jody-app board/Board.jsx canTab: no limit
    tabs: { max: Infinity },
    ...(drop ? { drop } : {}),
  };
}

/** Today's jody-app capabilities (PARITY_TABLE.widget); only the Files widget took drops. */
export function dataWidgetParityCaps(item: DataWidgetItem, newId?: () => string, now?: () => number): Capabilities {
  const caps = parityCapsFor('widget')(item);
  if (kindOfItem(item) === 'files') caps.drop = dataWidgetDrop('files', newId, now);
  return caps;
}

function makeRender(opts: DataWidgetOptions) {
  return function DataWidgetView({ item, api }: WidgetRenderProps<DataWidgetItem>) {
    const d = item.data;
    // a window with tabs: every member draws the strip; picking a tab makes that member the active one
    const clock = useClock();
    const board = useContext(BoardContext);
    const group = useTabGroup(item);
    const tabs: WidgetViewTab[] | undefined =
      group.length > 1
        ? group.map((m) => ({
            id: m.id,
            title: m.data.title || TITLES[kindOfItem(m) as RendererName] || 'Widget',
            renderer: kindOfItem(m),
          }))
        : undefined;
    const onAction = (a: WidgetAction) => {
      switch (a.name) {
        case 'tab':
          if (!tabs || a.payload.id === item.id) return;
          return api.apply(
            group.map((m): Op => ({
              op: 'patch',
              id: m.id,
              set: { tab: { ...m.tab!, active: m.id === a.payload.id } },
            })),
            'Switch tab',
          );
        case 'rename':
          return api.update({ title: a.payload.title }, { label: 'Rename' });
        case 'fold':
          return api.toggleFold();
        case 'remove':
          return api.remove();
        // the board docks and floats its own windows; the app hears about it after
        case 'dock':
          board?.rt.dock(item.id, a.payload.side);
          return opts.onAction?.(a, api);
        case 'float': {
          const rt = board?.rt;
          if (rt) {
            const v = rt.camera.viewport();
            rt.undock(item.id, rt.camera.screenToWorld({ x: v.w / 2, y: v.h / 2 }));
          }
          return opts.onAction?.(a, api);
        }
        case 'view':
          return api.update({ view: a.payload.view }, { label: 'Change view' });
        case 'toggle': {
          const { id, done } = a.payload;
          const local = (d.items || []) as ChecklistItem[];
          if (local.some((r) => r.id === id))
            api.update({ items: local.map((r) => (r.id === id ? { ...r, done } : r)) }, { label: 'Check' });
          else {
            const view = (d.data?.view || {}) as { items?: ChecklistItem[] };
            api.update(
              {
                data: {
                  ...d.data,
                  view: { ...view, items: (view.items || []).map((r) => (r.id === id ? { ...r, done } : r)) },
                },
              },
              { label: 'Check' },
            );
          }
          return opts.onAction?.(a, api);
        }
        default:
          return opts.onAction?.(a, api);
      }
    };
    return (
      <WidgetView
        recipe={d.title && d.recipe ? { ...d.recipe, name: d.title } : d.recipe}
        renderer={d.recipe?.renderer ? undefined : kindOfItem(item)}
        title={d.title}
        data={d.data}
        status={d.status}
        dataAt={d.dataAt}
        state={d.state}
        busy={d.busy}
        tabs={tabs}
        activeTab={tabs ? item.id : undefined}
        widget={{ id: item.id, view: d.view, added: d.added, hidden: d.hidden, items: d.items, links: d.links }}
        variant={api.docked ? 'docked' : 'card'}
        folded={api.folded}
        fresh={!!item.born && (opts.now ?? clock)() - item.born < 1500}
        docked={api.docked}
        canDock={!!api.caps.dock}
        renameable
        interactive={opts.interactive !== false}
        renderers={opts.renderers}
        logos={opts.logos}
        onAction={onAction}
        now={(opts.now ?? clock)()}
        timeZone={opts.timeZone}
        locale={opts.locale}
      />
    );
  };
}

/** A data widget declaration plus its seeded sample, for seeding boards. */
export type DataWidgetDef = BoardWidgetDef<DataWidgetItem> & {
  /** The renderer this declaration draws (undefined for the generic `widget` type, which reads `data.kind`). */
  kind?: RendererName;
  /** Size and data of a filled sample item, from a seed. */
  sample(seed?: number | string, now?: number): Pick<DataWidgetItem, 'w' | 'h' | 'data'>;
};

/** Item type of the declaration for one kind: `widget-inbox`, `widget-kpi` ... */
export const dataWidgetType = (kind: RendererName): string => `widget-${kind}`;

/** The kind an item draws: `data.kind`, else the one in its type (`widget-inbox`). */
export const kindOfItem = (item: Pick<DataWidgetItem, 'type' | 'data'>): string =>
  item.data?.kind || (item.type.startsWith('widget-') ? item.type.slice(7) : '');

const TITLES: Record<RendererName, string> = {
  timeline: 'Timeline',
  meetings: 'Meetings',
  inbox: 'Inbox',
  brief: 'Brief',
  checklist: 'Checklist',
  list: 'List',
  note: 'Note',
  links: 'Links',
  kpi: 'Number',
  progress: 'Progress',
  table: 'Table',
  files: 'Files',
};

/**
 * The data widget declarations: the generic `widget` type (renderer in `data.kind`, jody-app's model) and one
 * `widget-<kind>` type per renderer. Host actions go to `opts.onAction`.
 */
export function createDataWidgets(opts: DataWidgetOptions = {}): DataWidgetDef[] {
  const newId = opts.newId ?? randomId;
  const now = opts.now ?? Date.now;
  const render = makeRender(opts);
  const base = {
    category: 'widgets' as const,
    render,
    caps: (item: DataWidgetItem) => dataWidgetCaps(item, newId, now),
    parityCaps: (item: DataWidgetItem) => dataWidgetParityCaps(item, newId, now),
    kinds: (item: DataWidgetItem) => ['card', 'widget', `widget:${kindOfItem(item) || 'unknown'}`],
  };
  const sampleOf = (kind: RendererName) => (seed?: number | string, at?: number) => ({
    ...SAMPLE_SIZE[kind],
    data: sampleWidgetData(kind, seed, at),
  });
  const generic: DataWidgetDef = {
    ...defineWidget<DataWidgetItem>({
      ...base,
      type: 'widget',
      title: 'Widget',
      icon: LayoutDashboard,
      create: () => ({ ...SAMPLE_SIZE.note, data: { kind: 'note', title: 'Note' } }),
    }),
    sample: sampleOf('note'),
  };
  const perKind = RENDERER_NAMES.map((kind): DataWidgetDef => ({
    ...defineWidget<DataWidgetItem>({
      ...base,
      type: dataWidgetType(kind),
      title: TITLES[kind],
      icon: LayoutDashboard,
      create: () => ({ ...SAMPLE_SIZE[kind], data: { kind, title: TITLES[kind] } }),
    }),
    kind,
    sample: sampleOf(kind),
  }));
  // the table and visual cards have their own item types (`table`, `viz`), jody-app's names; their item data differs
  // from `DataWidgetData`, hence the cast (the array's element type stays the one the playground reads)
  const cards = createTableVizWidgets(opts) as unknown as DataWidgetDef[];
  return [generic, ...perKind, ...cards];
}

/** The data widget declarations with no host action handler (stories, tests, the playground). */
export const dataWidgets: DataWidgetDef[] = createDataWidgets();

const byType = (t: string): DataWidgetDef => dataWidgets.find((d) => d.type === t)!;
/** The generic `widget` declaration (renderer in `data.kind`). */
export const widgetDef = byType('widget');
export const timelineWidget = byType('widget-timeline');
export const meetingsWidget = byType('widget-meetings');
export const inboxWidget = byType('widget-inbox');
export const briefWidget = byType('widget-brief');
export const checklistWidget = byType('widget-checklist');
export const listWidget = byType('widget-list');
export const noteWidget = byType('widget-note');
export const linksWidget = byType('widget-links');
export const kpiWidget = byType('widget-kpi');
export const progressWidget = byType('widget-progress');
export const tableWidget = byType('widget-table');
export const filesWidget = byType('widget-files');
/** The `table` declaration: the editable spreadsheet card (DataGrid). */
export const tableCardWidget = byType('table');
/** The `viz` declaration: the chart card (AutoChart) over a table. */
export const vizCardWidget = byType('viz');
