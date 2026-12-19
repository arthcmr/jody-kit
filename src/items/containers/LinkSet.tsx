import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  AppWindow,
  ChevronUp,
  ExternalLink,
  Image as ImageIcon,
  LayoutGrid,
  LayoutList,
  Link2,
  List,
  MoreHorizontal,
  Plus,
} from 'lucide-react';
import type { DropPreview, Item, Op } from '../../board/core/types';
import type { WidgetRenderProps } from '../../board/react/defs';
import {
  flowAddLinksOps,
  flowLayoutOps,
  flowViewOps,
  headOf,
  setTitle,
  viewOf,
  type LinkView,
} from '../../board/core/layout/flow';
import { byOrder } from '../../board/core/layout/rect';
import { ViewToggle, type ViewToggleOption } from '../../primitives/ViewToggle';
import { InlineEdit } from '../../primitives/InlineEdit';
import { Menu } from '../../overlays/Menu';
import type { MenuEntry } from '../../overlays/MenuParts';
import { cx } from '../../internal/cx';
import { useDropPreview } from './context';
import { LinkTile } from './LinkTile';
import { useLinkSetServices, type LinkSetServices } from './LinkSetServices';
import { ON_TINT, ZONE_BG } from './tones';
import type { LinkData, LinkItem, LinkSetItem } from './types';
import { linksIn } from './urls';

export interface LinkSetLabels {
  moveHint: string;
  renameHint: string;
  name: string;
  count: (n: number) => string;
  view: string;
  gallery: string;
  summary: string;
  compact: string;
  addLink: string;
  addLinkHint: string;
  addOpenTabs: string;
  addOpenTabsHint: string;
  openAll: string;
  openAllHint: string;
  showPreviews: string;
  showPreviewsHint: string;
  placeholder: string;
  invalid: string;
  more: string;
  rename: string;
  dockRight: string;
  dockLeft: string;
  floatOut: string;
  remove: string;
  collapse: string;
  expand: (title: string) => string;
  menuOf: (title: string) => string;
  empty: string;
  emptyDocked: string;
  dropIn: (title: string) => string;
  noTabs: string;
  tabsHere: string;
  addedTabs: (n: number) => string;
  opened: (n: number) => string;
}

export const LINKSET_LABELS: LinkSetLabels = {
  moveHint: 'Drag to move it, with its links',
  renameHint: 'Double-click to rename',
  name: 'Links name',
  count: (n) => `${n} link${n === 1 ? '' : 's'}`,
  view: 'View',
  gallery: 'Gallery: big pictures',
  summary: 'Summary: title and description',
  compact: 'Compact: just the titles',
  addLink: 'Add link',
  addLinkHint: 'Add a link',
  addOpenTabs: 'Add open tabs',
  addOpenTabsHint: 'Add the web pages open in this window',
  openAll: 'Open all',
  openAllHint: 'Open every link in new tabs',
  showPreviews: 'Show previews',
  showPreviewsHint: "Chrome asks once, so Jody can read each page's picture and title",
  placeholder: 'Paste a link, then Enter',
  invalid: 'That is not a link. Try example.org',
  more: 'More',
  rename: 'Rename',
  dockRight: 'Dock to the right sidebar',
  dockLeft: 'Dock to the left sidebar',
  floatOut: 'Float on the board',
  remove: 'Delete the section (keep the links)',
  collapse: 'Collapse',
  expand: (t) => `Open ${t}`,
  menuOf: (t) => `${t} menu`,
  empty: 'Drag links here, paste one with Add link, or add the tabs you have open.',
  emptyDocked: 'Add a link with +, or the tabs you have open from ⋯.',
  dropIn: (t) => `Drop in ${t}`,
  noTabs: 'No web pages are open in this window',
  tabsHere: 'Those tabs are already here',
  addedTabs: (n) => `Added ${n} open tab${n === 1 ? '' : 's'}`,
  opened: (n) => `Opened ${n} tab${n === 1 ? '' : 's'}`,
};

export interface LinkSetProps extends WidgetRenderProps<LinkSetItem> {
  /** Drop preview over the card. Default: read from ContainerViewProvider. */
  drop?: DropPreview | null;
  /** Overrides the provided services. */
  services?: LinkSetServices;
  /** Visible strings. */
  labels?: Partial<LinkSetLabels>;
  /** Id maker for new link items. Default: random ids. */
  makeId?: () => string;
  /** Docked width in px (the `dock.w`); two gallery columns from 520. Default `item.dock.w` or 420. */
  dockWidth?: number;
  className?: string;
}

const randomId = () => `lnk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Text of a `link` item when the box is still empty; the board fills it (links.js addLinks). */
const makeLink =
  (makeId: () => string) =>
  (type: string, data: Record<string, unknown>): Item => ({
    id: makeId(),
    type,
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    by: 'you',
    born: Date.now(),
    data,
  });

const btn =
  'focus-ring flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[13.5px] font-medium text-ink-2 hover:bg-[color:var(--panel2)] hover:text-ink';

/**
 * The Links card (links/LinkSet.jsx): a zone with a header (icon, name, count, view switch, Add link, Add open tabs,
 * Open all, more) whose members are `link` items flowed by the core `flow` layout. Docked, it is a 420 px window in
 * the compact view (focus/ItemPanel.jsx) that draws its links itself. New in the kit: a drag-over highlight with an
 * insertion line, and URL checking in Add link.
 */
export function LinkSet({
  item,
  api,
  drop,
  services,
  labels: lp,
  makeId = randomId,
  dockWidth,
  className,
}: LinkSetProps) {
  const L = { ...LINKSET_LABELS, ...lp };
  const svc = useLinkSetServices(services);
  const view = viewOf(item);
  const title = setTitle(item);
  const members = api.children.slice().sort(byOrder);
  const n = members.length;
  const docked = api.docked || !!item.dock;
  const pv = useDropPreview(item.id, docked ? null : drop);

  const [edit, setEdit] = useState(false);
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState('');
  const [bad, setBad] = useState(false);

  // previews: any member link without one is read once (added here, or dragged in). One controller for the card's
  // life: a re-render (a patch, new service objects) must not abort a read that is still running.
  const tried = useRef(new Set<string>());
  const abort = useRef<AbortController | null>(null);
  const svcRef = useRef(svc);
  const apiRef = useRef(api);
  useLayoutEffect(() => {
    svcRef.current = svc;
    apiRef.current = api;
  });
  const hasFetch = !!svc.fetchPreview;
  const missingKey = members
    .filter(
      (m) =>
        m.type === 'link' && (m.data as LinkData).url && !(m.data as LinkData).og && !(m.data as LinkData).ogLoading,
    )
    .map((m) => m.id)
    .join(',');
  useEffect(
    () => () => {
      // drop the controller too: under StrictMode this cleanup runs once right after mount, and a kept, aborted
      // controller would silently cancel every later read
      abort.current?.abort();
      abort.current = null;
    },
    [],
  );
  useEffect(() => {
    const { fetchPreview, canPreview } = svcRef.current;
    if (!fetchPreview || !canPreview || !missingKey) return;
    const todo = apiRef.current.children.filter(
      (m) => missingKey.split(',').includes(m.id) && !tried.current.has(m.id),
    );
    if (!todo.length) return;
    const ac = (abort.current ??= new AbortController());
    for (const m of todo) tried.current.add(m.id);
    (async () => {
      for (const m of todo) {
        if (ac.signal.aborted) return;
        const d = m.data as LinkData;
        apiRef.current.apply([{ op: 'patch', id: m.id, set: {}, data: { ogLoading: true } }], 'Link preview');
        const og = await fetchPreview(d.url, ac.signal).catch(() => null);
        if (ac.signal.aborted) return;
        apiRef.current.apply(
          [
            {
              op: 'patch',
              id: m.id,
              set: {},
              data: {
                og: og || { title: '', image: '', desc: '', icon: '' },
                ogLoading: false,
                ...(og?.title && !d.titleSet ? { title: og.title } : {}),
              },
            },
          ],
          'Link preview',
        );
      }
    })();
  }, [missingKey, svc.canPreview, hasFetch]);

  const needPreview = members.some((m) => m.type === 'link' && !(m.data as LinkData).og);
  const showPrev = needPreview && !svc.canPreview && !!svc.requestPreviews;

  const addUrls = (list: Array<string | { url: string; title?: string }>, label: string): number => {
    const ops = flowAddLinksOps(item, list, members, makeLink(makeId));
    if (ops.length) api.apply(ops, label);
    return ops.filter((o) => o.op === 'add').length;
  };
  const commit = () => {
    const v = url.trim();
    if (!v) {
      setBad(false);
      setAdding(false);
      return;
    }
    const urls = linksIn(v);
    if (!urls) {
      setBad(true);
      return;
    }
    addUrls(urls, 'Add link');
    setUrl('');
    setBad(false);
    setAdding(false);
  };
  const addTabs = async () => {
    if (!svc.addOpenTabs) return;
    const tabs = await svc.addOpenTabs().catch(() => []);
    if (!tabs.length) return svc.notify?.(L.noTabs);
    const k = addUrls(tabs, L.addOpenTabs);
    svc.notify?.(k ? L.addedTabs(k) : L.tabsHere);
  };
  const openAll = () => {
    const urls = members.map((m) => (m.data as LinkData).url).filter(Boolean);
    urls.forEach((u) => svc.openUrl(u));
    if (urls.length) svc.notify?.(L.opened(urls.length));
  };
  const setView = (v: LinkView) => {
    const ops = flowViewOps(item, v, members);
    if (ops.length) api.apply(ops, 'View');
  };
  const dockTo = (side: 'left' | 'right') => {
    const ops: Op[] = [
      { op: 'patch', id: item.id, set: { dock: { side, col: 0, row: 0, w: 420, prevView: view } } },
      ...flowViewOps(item, 'compact', members),
    ];
    api.apply(ops, 'Dock');
  };
  const floatOut = () => {
    const back = (item.dock?.prevView as LinkView | undefined) || 'gallery';
    const free = { ...item, dock: undefined };
    api.apply([{ op: 'patch', id: item.id, set: { dock: undefined } }, ...flowViewOps(free, back, members)], 'Float');
  };
  const removeSet = () => {
    api.apply(
      [
        ...members.map((m): Op => ({ op: 'patch', id: m.id, set: { parent: undefined } })),
        { op: 'remove', id: item.id },
      ],
      'Delete Links',
    );
  };
  const updateMember = (id: string) => (d: Partial<LinkData>) =>
    api.apply([{ op: 'patch', id, set: {}, data: d }], 'Edit link');

  const viewOptions: ViewToggleOption<LinkView>[] = [
    { value: 'gallery', label: L.gallery, icon: <LayoutGrid size={docked ? 15 : 16} /> },
    { value: 'summary', label: L.summary, icon: <LayoutList size={docked ? 15 : 16} /> },
    { value: 'compact', label: L.compact, icon: <List size={docked ? 15 : 16} /> },
  ];

  const addInput = (cls: string) => (
    <span className="relative inline-flex">
      <input
        data-nodrag
        autoFocus
        value={url}
        aria-label={L.addLink}
        aria-invalid={bad || undefined}
        aria-describedby={bad ? `${item.id}-bad` : undefined}
        onChange={(e) => {
          setUrl(e.target.value);
          if (bad) setBad(false);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') {
            setUrl('');
            setBad(false);
            setAdding(false);
          }
        }}
        placeholder={L.placeholder}
        className={cx(
          cls,
          'rounded-[10px] border bg-[color:var(--panel)] px-3 text-[13.5px] text-ink outline-none',
          bad ? 'border-loss' : 'border-[color:var(--acc)]',
        )}
      />
      {bad && (
        <span
          id={`${item.id}-bad`}
          role="alert"
          data-jk-part="invalid"
          className="absolute left-0 top-[calc(100%+4px)] z-10 whitespace-nowrap rounded-[8px] bg-[color:var(--panel)] px-2 py-1 text-[12.5px] text-loss shadow-[var(--sh)]"
        >
          {L.invalid}
        </span>
      )}
    </span>
  );

  const menu = (entries: MenuEntry[], label: string, cls: string, size: number) => (
    <Menu
      items={entries}
      placement="bottom-end"
      aria-label={label}
      menuClassName="min-w-[240px]"
      trigger={({ open: _o, ...t }) => (
        <button {...t} type="button" data-nodrag aria-label={label} className={cls}>
          <MoreHorizontal size={size} />
        </button>
      )}
    />
  );

  if (docked) {
    const w = dockWidth ?? item.dock?.w ?? 420;
    const two = view === 'gallery' && w >= 520;
    const iconBtn =
      'focus-ring grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] text-[color:var(--mute)] transition hover:bg-[color:var(--panel2)] hover:text-ink';
    const folded = api.folded;
    return (
      <section
        data-jk="linkset"
        data-docked=""
        aria-label={title}
        className={cx(
          'relative flex w-full flex-col rounded-[24px] border border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[var(--sh)]',
          !folded && 'h-full',
          className,
        )}
      >
        <header
          data-jk-part="head"
          className={cx(
            'flex h-[56px] shrink-0 items-center gap-2 pl-4 pr-2',
            !folded && 'border-b border-[color:var(--pline)]',
          )}
        >
          <span className="grid h-[26px] w-[26px] flex-none place-items-center">
            <span
              className="grid h-[24px] w-[24px] place-items-center rounded-[7px] bg-[color:var(--acc)]"
              style={{ color: ON_TINT }}
            >
              <Link2 size={14} />
            </span>
          </span>
          <h3 className="m-0 min-w-0 flex-1 truncate font-sans text-[15px] font-bold leading-tight tracking-[-0.01em] text-ink">
            {title}
          </h3>
          {!folded && (
            <ViewToggle
              size="sm"
              aria-label={L.view}
              value={view}
              onChange={setView}
              options={viewOptions}
              data-nodrag
            />
          )}
          {!folded && (
            <button
              type="button"
              data-nodrag
              className={iconBtn}
              onClick={() => setAdding((a) => !a)}
              aria-label={L.addLinkHint}
              title={L.addLinkHint}
            >
              <Plus size={17} />
            </button>
          )}
          {menu(
            [
              svc.canAddOpenTabs && { id: 'tabs', label: L.addOpenTabs, onSelect: addTabs },
              { id: 'open', label: L.openAll, onSelect: openAll, disabled: !n },
              { id: 'float', label: L.floatOut, onSelect: floatOut },
              { id: 'remove', label: L.remove, onSelect: removeSet },
            ],
            L.menuOf(title),
            iconBtn,
            17,
          )}
          <button
            type="button"
            data-nodrag
            className={iconBtn}
            onClick={() => api.toggleFold()}
            aria-label={folded ? L.expand(title) : L.collapse}
            aria-expanded={!folded}
          >
            <ChevronUp
              size={18}
              className={cx('transition-transform duration-200 motion-reduce:transition-none', folded && 'rotate-180')}
            />
          </button>
        </header>
        {!folded && (
          <>
            {adding && (
              <div className="relative border-b border-[color:var(--pline)] px-3 py-2.5">
                {addInput('h-9 w-full min-w-[300px]')}
              </div>
            )}
            <div data-scroll data-jk-part="body" className="min-h-0 flex-1 overflow-auto rounded-b-[23px]">
              {n === 0 ? (
                <p className="m-0 px-5 py-8 text-center text-[13.5px] leading-snug text-[color:var(--mute)]">
                  {L.emptyDocked}
                </p>
              ) : (
                <div
                  className={cx(
                    'grid p-3',
                    view === 'compact' ? 'gap-2' : 'gap-3',
                    two ? 'grid-cols-2' : 'grid-cols-1',
                  )}
                >
                  {members.map((m) =>
                    m.type === 'link' ? (
                      <div key={m.id} style={{ height: view === 'compact' ? 46 : undefined }}>
                        <LinkTile item={m as LinkItem} view={view} onChange={updateMember(m.id)} services={services} />
                      </div>
                    ) : null,
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <LinkSetBoard
      item={item}
      api={api}
      L={L}
      title={title}
      n={n}
      pv={pv}
      className={className}
      edit={edit}
      setEdit={setEdit}
      actions={(narrow, label) => (
        <div
          data-nodrag
          data-jk-part="actions"
          className={cx('pointer-events-auto flex items-center gap-0.5', !narrow && 'ml-auto')}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <ViewToggle aria-label={L.view} value={view} onChange={setView} options={viewOptions} />
          <span className="mx-1.5 h-5 w-px bg-[color:var(--pline)]" aria-hidden="true" />
          {adding ? (
            addInput('h-9 w-[200px]')
          ) : (
            <button
              type="button"
              className={btn}
              onClick={() => setAdding(true)}
              title={L.addLinkHint}
              aria-label={L.addLink}
            >
              <Plus size={16} /> {label(L.addLink)}
            </button>
          )}
          {svc.canAddOpenTabs && (
            <button
              type="button"
              className={btn}
              onClick={addTabs}
              title={L.addOpenTabsHint}
              aria-label={L.addOpenTabs}
            >
              <AppWindow size={16} /> {label(L.addOpenTabs)}
            </button>
          )}
          {n > 0 && (
            <button type="button" className={btn} onClick={openAll} title={L.openAllHint} aria-label={L.openAll}>
              <ExternalLink size={16} /> {label(L.openAll)}
            </button>
          )}
          {showPrev && (
            <button
              type="button"
              className={btn}
              onClick={() => svc.requestPreviews?.()}
              title={L.showPreviewsHint}
              aria-label={L.showPreviews}
            >
              <ImageIcon size={16} /> {label(L.showPreviews)}
            </button>
          )}
        </div>
      )}
      more={(narrow) => (
        <div data-nodrag className={cx('pointer-events-auto relative shrink-0', narrow && 'ml-auto')}>
          {menu(
            [
              { id: 'rename', label: L.rename, onSelect: () => setEdit(true) },
              { id: 'right', label: L.dockRight, onSelect: () => dockTo('right') },
              { id: 'left', label: L.dockLeft, onSelect: () => dockTo('left') },
              { id: 'remove', label: L.remove, onSelect: removeSet },
            ],
            L.more,
            'focus-ring grid h-9 w-9 place-items-center rounded-[10px] text-ink-2 hover:bg-[color:var(--panel2)]',
            17,
          )}
        </div>
      )}
      buttons={2 + (svc.canAddOpenTabs ? 0 : -1) + (n > 0 ? 1 : 0) + (showPrev ? 1 : 0)}
      labelsWidth={62 + (svc.canAddOpenTabs ? 98 : 0) + (n > 0 ? 62 : 0) + (showPrev ? 100 : 0)}
      adding={adding}
    />
  );
}

interface BoardProps extends WidgetRenderProps<LinkSetItem> {
  L: LinkSetLabels;
  title: string;
  n: number;
  pv: DropPreview | null;
  className?: string;
  edit: boolean;
  setEdit: (on: boolean) => void;
  actions: (narrow: boolean, label: (t: string) => ReactNode) => ReactNode;
  more: (narrow: boolean) => ReactNode;
  /** Icon buttons after the view switch. */
  buttons: number;
  labelsWidth: number;
  adding: boolean;
}

// The card on the board: header (one row, or two when narrow), empty text, drag-over highlight (LinkSet.jsx:36-197).
function LinkSetBoard({
  item,
  api,
  L,
  title,
  n,
  pv,
  className,
  edit,
  setEdit,
  actions,
  more,
  buttons,
  labelsWidth,
  adding,
}: BoardProps) {
  const titleRef = useRef<HTMLElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const [tw, setTw] = useState({ t: 60, c: 52 });
  useLayoutEffect(() => {
    const t = titleRef.current?.scrollWidth || 60;
    const c = countRef.current?.scrollWidth || 52;
    if (t !== tw.t || c !== tw.c) setTw({ t, c });
  });
  // D-47/D-49: icon-only buttons when the labels do not fit, a second row when the icons would touch the title
  const icons = 104 + 13 + buttons * 38 + (adding ? 210 : 0);
  const need = 48 + 32 + 12 + tw.t + 12 + tw.c + 12 + icons + 12 + 36;
  const narrow = item.w < need;
  const label = (t: string) => (item.w >= need + labelsWidth ? t : null);
  const narrowNow = !!item.data.narrowHead;
  useEffect(() => {
    if (narrowNow === narrow) return;
    const next = { ...item, data: { ...item.data, narrowHead: narrow } };
    api.apply(
      [
        { op: 'patch', id: item.id, set: {}, data: { narrowHead: narrow } },
        ...flowLayoutOps(next, api.children.slice().sort(byOrder)),
      ],
      'Links layout',
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [narrow]);
  const head = headOf(item);
  const titleEl = edit ? (
    <InlineEdit
      editing
      value={title}
      label={L.name}
      maxLength={80}
      onCommit={(v) => api.update({ title: v }, { label: L.rename })}
      onEditingChange={(on) => !on && setEdit(false)}
      inputClassName="!h-10 w-[240px] !rounded-[8px] !border-2 !px-2 !text-[20px] font-semibold pointer-events-auto"
    />
  ) : (
    <b
      ref={titleRef}
      data-jk-part="title"
      className="min-w-0 truncate text-[20px] font-semibold tracking-[-0.01em] text-ink"
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEdit(true);
      }}
      title={L.renameHint}
    >
      {title}
    </b>
  );
  const icon = (
    <span
      className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[color:var(--acc)]"
      style={{ color: ON_TINT }}
    >
      <Link2 size={17} />
    </span>
  );
  const count = (
    <span
      ref={countRef}
      data-jk-part="count"
      className="shrink-0 whitespace-nowrap text-[13.5px] text-[color:var(--mute)]"
    >
      {L.count(n)}
    </span>
  );
  const line = pv?.line;
  return (
    <div
      data-jk="linkset"
      data-card="zone"
      data-view={viewOf(item)}
      data-hot={pv ? '' : undefined}
      className={cx('jk-linkset absolute inset-0 rounded-[24px]', className)}
      style={{ background: pv ? `color-mix(in srgb, var(--acc) 6%, ${ZONE_BG})` : ZONE_BG }}
    >
      {narrow ? (
        <div
          data-jk-part="head"
          className="pointer-events-auto flex cursor-grab flex-col justify-center gap-2 px-6"
          style={{ height: head - 8 }}
          title={L.moveHint}
        >
          <div className="flex min-w-0 items-center gap-3">
            {icon}
            {titleEl}
            {count}
            {more(true)}
          </div>
          {actions(true, label)}
        </div>
      ) : (
        <div
          data-jk-part="head"
          className="pointer-events-auto flex cursor-grab items-center gap-3 px-6"
          style={{ height: head - 8 }}
          title={L.moveHint}
        >
          {icon}
          {titleEl}
          {count}
          {actions(false, label)}
          {more(false)}
        </div>
      )}
      {n === 0 && (
        <p
          data-jk-part="empty"
          className="absolute inset-x-6 top-1/2 m-0 -translate-y-1/2 text-center text-[14px] text-[color:var(--mute)]"
          style={{ marginTop: head / 2 }}
        >
          {L.empty}
        </p>
      )}
      {line && (
        <span
          data-jk-part="insert-line"
          aria-hidden="true"
          className="jk-linkset-line"
          style={{
            left: Math.min(line.x1, line.x2) - item.x - 1.5,
            top: Math.min(line.y1, line.y2) - item.y,
            width: Math.max(3, Math.abs(line.x2 - line.x1)),
            height: Math.max(3, Math.abs(line.y2 - line.y1)),
          }}
        />
      )}
      {pv && (
        <span
          data-jk-part="drop-pill"
          className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[color:var(--acc)] px-2.5 py-1 text-[12px] font-semibold shadow-card"
          style={{ color: ON_TINT }}
        >
          {pv.label ?? L.dropIn(title)}
        </span>
      )}
    </div>
  );
}
