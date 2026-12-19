// Command bar: static commands, async result providers, recents and an optional quick-add row that previews what
// Enter will create. A full-screen sheet on phones. Works with no provider mounted.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../internal/cx';
import { useFocusTrap, useRestoreFocus } from '../internal/focus';
import { fuzzyScore } from '../internal/fuzzy';
import { usePersistentState } from '../internal/persistent';
import { useScrollLock } from '../internal/scrollLock';
import { browserStorage, type StorageAdapter } from '../internal/storage';
import { GlyphBolt, GlyphSearch } from '../overlays/_glyphs';
import { OverlaySpinner } from '../overlays/_spinner';
import { useLayerEscape, useOverlayLayer } from '../overlays/stack';
import { isTypingTarget, matchHotkey } from './hotkeys';
import { Keys } from './Keys';

/** Storage key of the recent list. */
export const COMMAND_BAR_RECENT_KEY = 'jodykit.commandbar.recent';

export interface CommandItem {
  /** Stable id (used for the recent list). */
  id: string;
  /** Row text. */
  label: string;
  /** Section heading while the query is empty (`Board`, `Jody`). */
  group?: string;
  /** Extra words that find it (`add`, `create`). */
  keywords?: string[];
  /** Leading icon (default: a search glyph). */
  icon?: ReactNode;
  /** Key spec shown at the right (`n`, `g d`, `mod+shift+z`). Display only. */
  shortcut?: string;
  /** Muted text after the label. */
  sub?: string;
  /** Runs after the bar closed. */
  onSelect?: () => void;
  /** Without `onSelect`: passed to `onNavigate`. */
  href?: string;
}

/** What a provider returns; the same shape as a command. */
export type CommandResult = CommandItem;
/** Async search: receives the trimmed query and an AbortSignal that fires when a newer query starts. */
export type CommandSearchFn = (query: string, signal: AbortSignal) => Promise<CommandResult[]>;

export interface CommandProvider {
  /** Stable id. */
  id: string;
  /** Section heading of its results (default `Results`). */
  group?: string;
  /** The search. */
  search: CommandSearchFn;
  /** Shortest query it runs for (default: the bar's `minQueryLength`). */
  minLength?: number;
}

export interface QuickAddConfig<P = unknown> {
  /** Parse the query into a preview, or null when it does not look like an entry. Runs on every keystroke. */
  parse: (query: string) => P | null;
  /** Enter on the preview row (Cmd/Ctrl+Enter when `onReview` is given): create it now. */
  onSubmit: (preview: P) => void | Promise<void>;
  /** With it, Enter opens a review step and Cmd/Ctrl+Enter saves at once. */
  onReview?: (preview: P) => void;
  /** Rich preview content. Default: `summary(preview)` or the preview's `summary` field. */
  renderPreview?: (preview: P) => ReactNode;
  /** Plain-text preview. */
  summary?: (preview: P) => string;
  /** Row title (default `Quick add`). */
  label?: string;
}

/** Visible strings with English defaults. */
export interface CommandBarLabels {
  /** Dialog name (default `Command bar`). */
  dialog?: string;
  /** Input name (default `Search commands`). */
  input?: string;
  /** Listbox name (default `Commands and results`). */
  list?: string;
  /** Heading of the recent list (default `Recent`). */
  recent?: string;
  /** Heading of matching commands (default `Commands`). */
  commands?: string;
  /** Default group of commands without one (default `Commands`). */
  defaultGroup?: string;
  /** Default provider heading (default `Results`). */
  results?: string;
  /** Status while providers run (default `Searching`). */
  searching?: string;
  /** Status when a provider failed (default `Some results could not be loaded`). */
  failed?: string;
  /** Cancel button on touch layouts (default `Cancel`). */
  cancel?: string;
  /** Quick add hints. */
  review?: string;
  save?: string;
  add?: string;
  saveNow?: string;
  quickAdd?: string;
}

export interface CommandBarProps<P = unknown> {
  /** Static commands, grouped by `group` while the query is empty. */
  commands?: CommandItem[];
  /** Async result providers (functions or provider objects). */
  providers?: Array<CommandSearchFn | CommandProvider>;
  /** Quick-add row. */
  quickAdd?: QuickAddConfig<P>;
  /** Controlled state. Without it the bar opens on the hotkey. */
  open?: boolean;
  /** Called with every requested change. */
  onOpenChange?: (open: boolean) => void;
  /** Opening key (default `mod+k`); `false` registers nothing. */
  hotkey?: string | false;
  /** Input placeholder. */
  placeholder?: string;
  /** Wait after the last keystroke before calling providers (default 200 ms). */
  debounceMs?: number;
  /** Providers run from this many characters (default 2). */
  minQueryLength?: number;
  /** Remember picks and list them first while the query is empty (default true). */
  recent?: boolean;
  /** How many recents to keep (default 5). */
  recentLimit?: number;
  /** Where recents are stored (default: localStorage, guarded, under `jodykit.commandbar.recent`). */
  storage?: StorageAdapter;
  /** Storage key of the recent list. */
  storageKey?: string;
  /** Status text when nothing matches (default `No matching commands`). */
  emptyText?: string;
  /** Called for items with `href` and no `onSelect`. */
  onNavigate?: (href: string) => void;
  /** Mac key symbols in shortcut hints; default: detected. */
  mac?: boolean;
  /** Visible strings. */
  labels?: CommandBarLabels;
}

type Entry = { key: string; kind: 'quick'; preview: unknown } | { key: string; kind: 'item'; item: CommandItem };
interface Section {
  id: string;
  title?: string;
  entries: Entry[];
}
interface RecentEntry {
  id: string;
  label: string;
  group?: string;
  sub?: string;
  href?: string;
}

const asProvider = (p: CommandSearchFn | CommandProvider, i: number): CommandProvider =>
  typeof p === 'function' ? { id: `provider-${i}`, search: p } : p;

/**
 * Command palette: combobox input over a grouped listbox. Fuzzy search over label, keywords, sub text and group;
 * async providers debounced (200 ms), aborted when the query changes, stale answers dropped; recents first while the
 * query is empty. Portal, focus trap and focus return, Escape on the top layer. Selecting closes the bar, then runs
 * the command.
 */
export function CommandBar<P = unknown>({
  commands = [],
  providers,
  quickAdd,
  open: openProp,
  onOpenChange,
  hotkey = 'mod+k',
  placeholder = 'Search or type a command',
  debounceMs = 200,
  minQueryLength = 2,
  recent = true,
  recentLimit = 5,
  storage,
  storageKey = COMMAND_BAR_RECENT_KEY,
  emptyText = 'No matching commands',
  onNavigate,
  mac,
  labels: L = {},
}: CommandBarProps<P>) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = openProp ?? innerOpen;
  const setOpen = useCallback(
    (v: boolean) => {
      setInnerOpen(v);
      onOpenChange?.(v);
    },
    [onOpenChange],
  );
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (!hotkey) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || !matchHotkey(e, hotkey, { mac })) return;
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
      if (plain && isTypingTarget(e.target) && !openRef.current) return;
      e.preventDefault();
      setOpen(!openRef.current);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hotkey, mac, setOpen]);

  const store = useMemo(() => storage ?? browserStorage(), [storage]);
  const [query, setQuery] = useState('');
  const [hi, setHi] = useState(0);
  const [results, setResults] = useState<Record<string, CommandResult[]>>({});
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [recents, setRecents] = usePersistentState<RecentEntry[]>(store, storageKey, []);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const base = useId().replace(/:/g, '');
  const listId = `${base}-list`;
  const layer = useOverlayLayer(open);
  useScrollLock(open);
  useLayerEscape(layer, open, () => setOpen(false));
  useRestoreFocus(open);
  useFocusTrap(panelRef, open, { initialFocus: inputRef, delay: 0, isTop: layer.isTop });

  useEffect(() => {
    if (open) {
      setQuery('');
      setHi(0);
      setResults({});
      setFailed(false);
    }
  }, [open]);

  const provs = useMemo(() => (providers ?? []).map(asProvider), [providers]);
  const provRef = useRef(provs);
  provRef.current = provs;
  const q = query.trim();

  // Async providers: debounced, each query aborts the previous one, stale answers are dropped.
  useEffect(() => {
    if (!open) return;
    const active = provRef.current.filter((p) => q.length >= (p.minLength ?? minQueryLength));
    if (!active.length) {
      setResults({});
      setLoading(false);
      setFailed(false);
      return;
    }
    const ctl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      let pending = active.length;
      let anyFailed = false;
      const done = () => {
        if (ctl.signal.aborted || --pending > 0) return;
        setLoading(false);
        setFailed(anyFailed);
      };
      for (const p of active) {
        Promise.resolve()
          .then(() => p.search(q, ctl.signal))
          .then((r) => {
            if (!ctl.signal.aborted) setResults((prev) => ({ ...prev, [p.id]: Array.isArray(r) ? r : [] }));
          })
          .catch(() => {
            if (!ctl.signal.aborted) {
              anyFailed = true;
              setResults((prev) => ({ ...prev, [p.id]: [] }));
            }
          })
          .finally(done);
      }
    }, debounceMs);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q, open, debounceMs, minQueryLength]);

  const preview = useMemo(() => (open && quickAdd && q ? quickAdd.parse(q) : null), [open, quickAdd, q]);

  const sections = useMemo<Section[]>(() => {
    const out: Section[] = [];
    if (preview != null) out.push({ id: 'quick', entries: [{ key: 'quick', kind: 'quick', preview }] });
    const item = (c: CommandItem): Entry => ({ key: c.id, kind: 'item', item: c });
    if (!q) {
      if (recent) {
        const byId = new Map(commands.map((c) => [c.id, c]));
        const rs = (Array.isArray(recents) ? recents : [])
          .map(
            (r) =>
              byId.get(r.id) ??
              (r.href ? ({ id: r.id, label: r.label, sub: r.sub, group: r.group, href: r.href } as CommandItem) : null),
          )
          .filter((c): c is CommandItem => !!c);
        if (rs.length)
          out.push({
            id: 'recent',
            title: L.recent ?? 'Recent',
            entries: rs.map((c) => ({ key: `recent:${c.id}`, kind: 'item', item: c })),
          });
      }
      const order: string[] = [];
      const by = new Map<string, CommandItem[]>();
      for (const c of commands) {
        const g = c.group ?? L.defaultGroup ?? 'Commands';
        if (!by.has(g)) {
          by.set(g, []);
          order.push(g);
        }
        by.get(g)!.push(c);
      }
      for (const g of order) out.push({ id: `group:${g}`, title: g, entries: by.get(g)!.map(item) });
      return out;
    }
    const scored = commands
      .map((c, i) => ({ c, i, s: fuzzyScore(q, c) }))
      .filter((x): x is { c: CommandItem; i: number; s: number } => x.s != null)
      .sort((a, b) => b.s - a.s || a.i - b.i);
    if (scored.length)
      out.push({ id: 'commands', title: L.commands ?? 'Commands', entries: scored.map((x) => item(x.c)) });
    for (const p of provs) {
      const r = results[p.id];
      if (r?.length)
        out.push({
          id: `provider:${p.id}`,
          title: p.group ?? L.results ?? 'Results',
          entries: r.map((c) => ({ key: `${p.id}:${c.id}`, kind: 'item', item: c })),
        });
    }
    return out;
  }, [preview, q, commands, recent, recents, provs, results, L.recent, L.defaultGroup, L.commands, L.results]);

  const flat = useMemo(() => sections.flatMap((s) => s.entries), [sections]);
  useEffect(() => setHi((h) => Math.min(h, Math.max(0, flat.length - 1))), [flat.length]);
  useEffect(() => setHi(0), [q]);
  const optId = (i: number) => `${base}-opt-${i}`;
  useEffect(() => {
    if (open) document.getElementById(optId(hi))?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hi, open]);

  const close = () => setOpen(false);
  const quickSubmit = (p: unknown, save: boolean) => {
    if (!quickAdd) return;
    close();
    if (save || !quickAdd.onReview) void quickAdd.onSubmit(p as P);
    else quickAdd.onReview(p as P);
  };
  const choose = (e: Entry, withMod = false) => {
    if (e.kind === 'quick') return quickSubmit(e.preview, withMod);
    const c = e.item;
    if (recent) {
      const entry: RecentEntry = { id: c.id, label: c.label, group: c.group, sub: c.sub, href: c.href };
      setRecents((prev) =>
        [entry, ...(Array.isArray(prev) ? prev : []).filter((r) => r.id !== c.id)].slice(0, recentLimit),
      );
    }
    close();
    if (c.onSelect) c.onSelect();
    else if (c.href) onNavigate?.(c.href);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHi((h) => Math.min(h + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHi((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Home' && e.ctrlKey) {
      e.preventDefault();
      setHi(0);
    } else if (e.key === 'End' && e.ctrlKey) {
      e.preventDefault();
      setHi(Math.max(0, flat.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const mod = e.metaKey || e.ctrlKey;
      if (mod && preview != null) return quickSubmit(preview, true);
      const entry = flat[hi];
      if (entry) choose(entry, mod);
    }
  };

  if (!open || typeof document === 'undefined') return null;
  const hasQuick = preview != null && !!quickAdd;
  const qa = quickAdd;
  let idx = -1;
  return createPortal(
    <div
      data-overlay="command-bar"
      data-jk-layer=""
      style={{ zIndex: layer.zIndex }}
      className="jk-backdrop safe-pt m-fade-in fixed inset-0 flex items-start justify-center px-4 pt-[12vh] phone:p-0"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && layer.isTop()) close();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={L.dialog ?? 'Command bar'}
        data-jk="command-bar"
        className="jk-cmdk flex max-h-[min(34rem,76vh)] w-full max-w-xl flex-col overflow-hidden phone:h-full phone:max-h-none phone:max-w-none"
      >
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line-2 px-4">
          <GlyphSearch size={16} className="shrink-0 text-ink-3" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-label={L.input ?? 'Search commands'}
            aria-expanded={flat.length > 0}
            aria-controls={flat.length > 0 ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={flat.length > 0 ? optId(hi) : undefined}
            placeholder={placeholder}
            enterKeyHint="go"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="ui-input h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-3 focus:outline-none"
          />
          {loading && <OverlaySpinner className="text-ink-3" />}
          <kbd className="kbd touch:hidden" aria-hidden="true">
            Esc
          </kbd>
          <button
            type="button"
            onClick={close}
            className="tap focus-ring hidden shrink-0 rounded-md px-1 text-sm text-ink-2 touch:inline"
          >
            {L.cancel ?? 'Cancel'}
          </button>
        </div>
        {hasQuick && qa?.onReview && (
          <div className="hidden gap-2 border-b border-line-2 px-4 py-2.5 touch:flex">
            <button
              type="button"
              onClick={() => quickSubmit(preview, false)}
              className="tap focus-ring h-9 rounded-lg border border-line px-3.5 text-sm font-medium text-ink"
            >
              {L.review ?? 'Review'}
            </button>
            <button
              type="button"
              onClick={() => quickSubmit(preview, true)}
              className="tap focus-ring h-9 rounded-lg border border-ink bg-ink px-3.5 text-sm font-medium text-paper"
            >
              {L.saveNow ?? 'Save now'}
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
          {flat.length > 0 && (
            <div id={listId} role="listbox" aria-label={L.list ?? 'Commands and results'}>
              {sections.map((s) => (
                <div key={s.id} role="group" aria-label={s.title ?? L.quickAdd ?? 'Quick add'}>
                  {s.title && (
                    <div aria-hidden="true" className="jk-cmdk-group px-2.5 pb-1 pt-2.5 text-xs font-semibold">
                      {s.title}
                    </div>
                  )}
                  {s.entries.map((en) => {
                    const i = ++idx;
                    const active = i === hi;
                    return (
                      <div
                        key={en.key}
                        id={optId(i)}
                        role="option"
                        tabIndex={-1}
                        aria-selected={active}
                        onMouseMove={() => i !== hi && setHi(i)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => choose(en, e.metaKey || e.ctrlKey)}
                        className="jk-cmdk-item flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 text-[14px] touch:min-h-[48px]"
                      >
                        {en.kind === 'quick' ? (
                          <QuickRow preview={en.preview as P} cfg={qa!} mac={mac} labels={L} />
                        ) : (
                          <>
                            <span className="flex w-4 shrink-0 justify-center text-ink-3" aria-hidden="true">
                              {en.item.icon ?? <GlyphSearch size={14} />}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-ink">
                              {en.item.label}
                              {en.item.sub && <span className="jk-mute ml-2 text-xs">{en.item.sub}</span>}
                            </span>
                            {en.item.shortcut && (
                              <span className="touch:hidden">
                                <Keys keys={en.item.shortcut} mac={mac} />
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          <div role="status" aria-live="polite" className="px-2.5 py-2 text-sm text-ink-2 empty:hidden">
            {loading
              ? (L.searching ?? 'Searching')
              : failed
                ? (L.failed ?? 'Some results could not be loaded')
                : flat.length === 0
                  ? emptyText
                  : ''}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function QuickRow<P>({
  preview,
  cfg,
  mac,
  labels: L,
}: {
  preview: P;
  cfg: QuickAddConfig<P>;
  mac?: boolean;
  labels: CommandBarLabels;
}) {
  const text = cfg.renderPreview
    ? cfg.renderPreview(preview)
    : cfg.summary
      ? cfg.summary(preview)
      : ((preview as { summary?: string } | null)?.summary ?? '');
  return (
    <>
      <span className="flex w-4 shrink-0 justify-center text-ink-3" aria-hidden="true">
        <GlyphBolt size={14} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="font-medium text-ink">{cfg.label ?? L.quickAdd ?? 'Quick add'}</span>
        <span className="ml-2 text-ink-2">{text}</span>
      </span>
      <span className={cx('flex shrink-0 items-center gap-1 text-2xs text-ink-2 touch:hidden')}>
        {cfg.onReview ? (
          <>
            <Keys keys="enter" mac={mac} /> {L.review?.toLowerCase() ?? 'review'} <Keys keys="mod+enter" mac={mac} />{' '}
            {L.save ?? 'save'}
          </>
        ) : (
          <>
            <Keys keys="enter" mac={mac} /> {L.add ?? 'add'}
          </>
        )}
      </span>
    </>
  );
}
