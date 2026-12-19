import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { SearchField } from '../forms';
import { IconX } from '../icons';
import { cx } from '../internal/cx';
import { Popover, type PopoverProps } from '../overlays';
import { Tabs } from '../primitives';

/** One thing the gallery can add. The app builds the list from its widget registry. */
export interface GalleryEntry {
  /** Registry type or any stable id. Passed back through `onPick`. */
  type: string;
  /** Name on the tile. */
  title: string;
  /** Icon of a compact tile, or shown big in the card when there is no `preview`. */
  icon?: ReactNode;
  /** Id of the group it belongs to. Entries of an unknown group go into a group made from the id. */
  group: string;
  /** One or two lines under a card title; also searched. */
  description?: string;
  /** Shortcut hint on a compact tile, for example `N`. */
  keys?: string;
  /** Extra words the search matches. */
  tags?: string[];
  /** A picture of what it adds. With one the entry is a card (4 by 3), without it a compact tile. */
  preview?: ReactNode;
  /** Not built yet: the card is dimmed and wears a "Soon" badge. Picking it still calls `onPick`. */
  soon?: boolean;
  /** Short name for a compact tile when the title is long. */
  shortTitle?: string;
}

/** A group of entries: a tab and a heading. */
export interface GalleryGroup {
  /** Matches `GalleryEntry.group`. */
  id: string;
  /** Tab text and heading. */
  label: string;
  /** Heading on the All tab when it differs from the tab (the app calls the basics "Add"). */
  heading?: string;
  /** Columns of compact tiles (default 3). */
  columns?: 2 | 3;
}

/** Visible strings of the gallery. */
export interface GalleryLabels {
  title: string;
  search: string;
  all: string;
  close: string;
  tabs: string;
  seeAll: (count: number) => string;
  soon: string;
  empty: string;
  results: (count: number) => string;
}

const DEFAULT_LABELS: GalleryLabels = {
  title: 'Add to the board',
  search: 'Search templates, widgets and more',
  all: 'All',
  close: 'Close',
  tabs: 'What to add',
  seeAll: (n) => `See all ${n}`,
  soon: 'Soon',
  empty: 'Nothing called that yet.',
  results: (n) => (n === 1 ? '1 result' : `${n} results`),
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface GalleryPanelProps {
  /** Everything that can be added. */
  entries: GalleryEntry[];
  /** The groups, in tab order. Default: the groups found in `entries`, in first-seen order. */
  groups?: GalleryGroup[];
  /** Called with the entry that was picked (click or Enter). The gallery does not close itself: `Gallery` does. */
  onPick: (entry: GalleryEntry) => void;
  /** Called by the close button. Without it there is no close button. */
  onClose?: () => void;
  /** Text the search starts with (the right-click menu opens it searching). */
  initialQuery?: string;
  /** How many cards a group shows on the All tab before "See all" (default 6). */
  limit?: number;
  /** Focus the search field on mount (default true). */
  autoFocus?: boolean;
  /** Visible strings. */
  labels?: Partial<GalleryLabels>;
  /** Classes for the panel. */
  className?: string;
}

const matches = (e: GalleryEntry, q: string) =>
  !q ||
  [e.title, e.shortTitle, e.description, e.type, ...(e.tags ?? [])].filter(Boolean).join(' ').toLowerCase().includes(q);

/** The gallery content: search, tabs per group, tiles you can walk with the arrow keys. Put it in a Popover with `Gallery`. */
export function GalleryPanel({
  entries,
  groups: groupsProp,
  onPick,
  onClose,
  initialQuery = '',
  limit = 6,
  autoFocus = true,
  labels,
  className,
}: GalleryPanelProps) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const uid = useId().replace(/:/g, '');
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(initialQuery);
  const [tab, setTab] = useState('all');
  const [rover, setRover] = useState<string | null>(null);

  const groups = useMemo<GalleryGroup[]>(() => {
    const out = [...(groupsProp ?? [])];
    for (const e of entries) if (!out.some((g) => g.id === e.group)) out.push({ id: e.group, label: cap(e.group) });
    return out.filter((g) => entries.some((e) => e.group === g.id));
  }, [entries, groupsProp]);

  const query = q.trim().toLowerCase();
  const searching = !!query;
  const found = useMemo(() => entries.filter((e) => matches(e, query)), [entries, query]);
  const shown = groups
    .filter((g) => searching || tab === 'all' || tab === g.id)
    .map((g) => ({ g, list: found.filter((e) => e.group === g.id) }))
    .filter((x) => x.list.length > 0);
  const total = shown.reduce((n, x) => n + x.list.length, 0);

  const tiles = () => Array.from(root.current?.querySelectorAll<HTMLElement>('[data-gallery-tile]') ?? []);
  const focusTile = (el: HTMLElement | undefined) => el?.focus();

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const all = tiles();
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const cur = all[i]!;
    const r = cur.getBoundingClientRect();
    const rows = (dir: 1 | -1) => {
      const cand = all.filter((t) =>
        dir === 1 ? t.getBoundingClientRect().top > r.top + 4 : t.getBoundingClientRect().top < r.top - 4,
      );
      if (!cand.length) return undefined;
      const edge =
        dir === 1
          ? Math.min(...cand.map((t) => t.getBoundingClientRect().top))
          : Math.max(...cand.map((t) => t.getBoundingClientRect().top));
      const row = cand.filter((t) => Math.abs(t.getBoundingClientRect().top - edge) < 4);
      return row.reduce((a, b) =>
        Math.abs(b.getBoundingClientRect().left - r.left) < Math.abs(a.getBoundingClientRect().left - r.left) ? b : a,
      );
    };
    let next: HTMLElement | undefined;
    if (e.key === 'ArrowRight') next = all[i + 1];
    else if (e.key === 'ArrowLeft') next = all[i - 1];
    else if (e.key === 'ArrowDown') next = rows(1) ?? (r.height === 0 ? all[i + 3] : undefined);
    else if (e.key === 'ArrowUp') {
      next = rows(-1) ?? (r.height === 0 ? all[i - 3] : undefined);
      if (!next) {
        e.preventDefault();
        search.current?.focus();
        return;
      }
    } else if (e.key === 'Home') next = all[0];
    else if (e.key === 'End') next = all[all.length - 1];
    else return;
    e.preventDefault();
    focusTile(next);
  };

  const tabs = [{ value: 'all', label: L.all }, ...groups.map((g) => ({ value: g.id, label: g.label }))];
  const firstKey = shown[0]?.list[0]?.type;
  const tileKey = (e: GalleryEntry) => `${e.group}:${e.type}`;
  const rovingKey = rover ?? (firstKey ? tileKey(shown[0]!.list[0]!) : null);

  const renderTile = (e: GalleryEntry) => {
    const props = {
      'data-gallery-tile': e.type,
      tabIndex: rovingKey === tileKey(e) ? 0 : -1,
      onFocus: () => setRover(tileKey(e)),
      onClick: () => onPick(e),
    };
    if (e.preview !== undefined || e.description) {
      return (
        <button
          key={tileKey(e)}
          type="button"
          {...props}
          title={e.description}
          className="group focus-ring flex min-w-0 flex-col gap-1.5 rounded-[14px] p-1.5 text-left hover:bg-panel2"
        >
          <div
            className={cx(
              'relative aspect-[4/3] w-full rounded-[12px] bg-panel2 p-2.5 transition group-hover:bg-panel',
              e.soon && 'opacity-70',
            )}
          >
            {e.preview ?? <span className="grid h-full w-full place-items-center text-ink-2">{e.icon}</span>}
            {e.soon && (
              <span className="absolute right-2 top-2 rounded-full bg-inkp px-1.5 py-px text-[10px] font-semibold text-panel">
                {L.soon}
              </span>
            )}
          </div>
          <b className="truncate px-1 text-[13px] font-semibold">{e.title}</b>
          {e.description && (
            <span className="-mt-1 line-clamp-2 px-1 text-[11.5px] leading-snug text-mute">{e.description}</span>
          )}
        </button>
      );
    }
    return (
      <button
        key={tileKey(e)}
        type="button"
        {...props}
        aria-keyshortcuts={e.keys}
        className="focus-ring flex h-[58px] items-center gap-2.5 rounded-[12px] border border-pline px-3 text-left hover:bg-panel2"
      >
        <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center text-ink-2">
          {e.icon}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{e.shortTitle ?? e.title}</span>
        {e.keys && <kbd className="kbd shrink-0">{e.keys}</kbd>}
      </button>
    );
  };

  return (
    <div
      ref={root}
      data-jk="gallery"
      className={cx('flex min-h-0 flex-col overflow-hidden', className)}
      style={{ height: 'min(640px, calc(100vh - 150px))' }}
      onKeyDown={onKeyDown}
    >
      <div className="flex items-center gap-2 px-4 pb-2 pt-4">
        <SearchField
          ref={search}
          label={L.search}
          variant="outlined"
          value={q}
          onChange={setQ}
          autoFocus={autoFocus}
          className="flex-1"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              e.stopPropagation();
              focusTile(tiles()[0]);
            }
          }}
        />
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={L.close}
            className="tap focus-ring grid h-10 w-10 place-items-center rounded-[10px] hover:bg-panel2"
          >
            <IconX size={18} />
          </button>
        )}
      </div>
      <div className="border-b border-pline px-3 pb-2">
        <Tabs
          aria-label={L.tabs}
          tabs={tabs}
          value={tab}
          onChange={setTab}
          idPrefix={`${uid}-tab`}
          panelId={() => `${uid}-panel`}
        />
      </div>
      <div
        id={`${uid}-panel`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${tab}`}
        data-scroll=""
        className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4"
      >
        <p className="sr-only" role="status" aria-live="polite">
          {searching ? L.results(total) : ''}
        </p>
        {total === 0 && <p className="px-2 py-6 text-center text-[13.5px] text-mute">{L.empty}</p>}
        {shown.map(({ g, list }) => {
          const compact = list.every((e) => e.preview === undefined && !e.description);
          const capped = !compact && tab === 'all' && !searching && list.length > limit;
          const rowsOf = capped ? list.slice(0, limit) : list;
          const all = entries.filter((e) => e.group === g.id).length;
          return (
            <section key={g.id} aria-labelledby={`${uid}-h-${g.id}`} data-group={g.id}>
              <div className="flex items-center px-1.5 pb-1 pt-3">
                <h3 id={`${uid}-h-${g.id}`} className="m-0 text-[13.5px] font-semibold">
                  {tab === 'all' && g.heading ? g.heading : g.label}
                </h3>
                {capped && (
                  <button
                    type="button"
                    className="focus-ring ml-auto rounded-md text-[12.5px] font-medium text-acc-ink hover:underline"
                    onClick={() => setTab(g.id)}
                  >
                    {L.seeAll(all)}
                  </button>
                )}
              </div>
              <div
                className={cx(
                  'grid gap-1.5',
                  compact ? (g.columns === 2 ? 'grid-cols-2' : 'grid-cols-3') : 'grid-cols-3 gap-1',
                )}
              >
                {rowsOf.map(renderTile)}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export interface GalleryProps extends GalleryPanelProps {
  /** Controlled open state. */
  open: boolean;
  /** Called with every requested change (Escape, outside press, close button, after a pick). */
  onOpenChange: (open: boolean) => void;
  /** What it hangs off: the dock's add button (from `renderGallery`). */
  anchor?: RefObject<HTMLElement | null>;
  /** Side and alignment (default `top-start`). */
  placement?: PopoverProps['placement'];
  /** Keep it open after a pick (default false). */
  keepOpen?: boolean;
}

/**
 * The add-item gallery: a popover above its anchor (a bottom sheet on phones) with search, tabs, groups and keyboard
 * navigation. It takes its entries as data, so the app can generate them from the widget registry.
 */
export function Gallery({
  open,
  onOpenChange,
  anchor,
  placement = 'top-start',
  keepOpen,
  onPick,
  onClose,
  labels,
  ...panel
}: GalleryProps) {
  const L = { ...DEFAULT_LABELS, ...labels };
  return (
    <Popover
      open={open}
      onOpenChange={onOpenChange}
      anchor={anchor}
      placement={placement}
      offset={10}
      sheetOnPhone
      title={L.title}
      aria-label={L.title}
      variant="plain"
      className="w-[560px] max-w-[calc(100vw-32px)] overflow-hidden rounded-[20px]"
    >
      <GalleryPanel
        {...panel}
        labels={labels}
        onPick={(e) => {
          onPick(e);
          if (!keepOpen) onOpenChange(false);
        }}
        onClose={() => {
          onClose?.();
          onOpenChange(false);
        }}
      />
    </Popover>
  );
}
