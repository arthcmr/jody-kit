// The master board: every registered item and widget on one full-viewport board (the kit's FullBoard), with light
// chrome to go through them. Chrome: page switch, jump to region, profile, theme and accent, read only, undo and redo,
// reset, a tool dock, a zoom control, the kit's mini map and selection bar, and a collapsible capability panel for the
// selected item. Below 1280 px the top bar folds into one menu; below 900 px the dock sidebars become sheets (the kit's
// DockLayer) and the panel becomes a bottom sheet. It opens on the first region at a zoom where cards are legible.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { BoardRuntime, Box, Capabilities, InteractionSettings, Tool } from 'jody-kit/board';
import { masterBoard } from '../../fixtures/boards/master';
import { CapabilityTable, JsonViewer } from 'jody-kit/devtools';
import type { Accent, Theme } from 'jody-kit/tokens';
import { PlaygroundBoard, type PlaygroundBoardHandle } from '../board/PlaygroundBoard';
import type { ShellControls } from '../Shell';

/** Items a visitor can jump to besides the regions: the types and states the app sync (D-96 to D-123) added. */
export const JUMP_ITEMS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'c-timer', label: 'Timer card' },
  { id: 'c-music', label: 'Music card' },
  { id: 'calendar-week', label: 'Calendar, week view' },
  { id: 'section-fill-blue', label: 'Section, coloured fill' },
  { id: 'section-fill-white', label: 'Section, white fill' },
  { id: 'c-slack-dm', label: 'Slack, direct message' },
  { id: 'w-inbox-accounts', label: 'Inbox, two accounts' },
];

const CAP_COLUMNS = ['move', 'resize', 'link', 'fold', 'dock', 'tabs', 'drop', 'nest', 'ports'] as const;
type CapCol = (typeof CAP_COLUMNS)[number];

/** True while the viewport matches the query. */
export function useMedia(query: string): boolean {
  const get = () => typeof window !== 'undefined' && window.matchMedia(query).matches;
  return useSyncExternalStore(
    (l) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', l);
      return () => m.removeEventListener('change', l);
    },
    get,
    () => false,
  );
}

/** One line per capability the item has right now. */
export function capsSummary(c: Capabilities): string[] {
  const out: string[] = [];
  if (c.move) out.push(typeof c.move === 'object' && c.move.handle === 'header' ? 'move (header)' : 'move');
  if (c.resize)
    out.push(
      `resize min ${c.resize.min.w}x${c.resize.min.h}${c.resize.aspect === 'keep' ? ', keep aspect' : ''}${c.resize.autoHeight ? ', auto height' : ''}`,
    );
  if (c.link) out.push(`link ${c.link.axes.join(' + ')}`);
  if (c.fold) out.push(`fold ${c.fold.height} (${c.fold.look})`);
  if (c.dock) out.push(`dock ${c.dock.width ?? 'own width'}${c.dock.view ? `, ${c.dock.view} view` : ''}`);
  if (c.tabs) out.push(`tabs ${Number.isFinite(c.tabs.max) ? c.tabs.max : 'any'}`);
  if (c.zone) out.push('zone');
  if (c.drop) out.push('drop target');
  if (c.nest) out.push(`nest ${c.nest.layout}`);
  if (c.ports) out.push(`ports ${c.ports.sides.join('')}`);
  return out;
}

/**
 * Fits a world box in the part of the view the docked windows and the chrome leave free. `box` defaults to every
 * item on the canvas. The board's own `camera.fit` pads evenly, which hides the board under the side panels.
 */
export function fitFree(
  rt: BoardRuntime,
  box?: Box | null,
  opts: { maxZoom?: number; animate?: boolean; docked?: boolean } = {},
) {
  const v = rt.camera.viewport();
  let b = box ?? null;
  if (!b) {
    const bs = rt
      .canvasOrder()
      .map((id) => rt.boxOf(id))
      .filter((x): x is NonNullable<typeof x> => !!x);
    if (!bs.length) return;
    const x = Math.min(...bs.map((q) => q.x));
    const y = Math.min(...bs.map((q) => q.y));
    b = { x, y, w: Math.max(...bs.map((q) => q.x + q.w)) - x, h: Math.max(...bs.map((q) => q.y + q.h)) - y };
  }
  let l = 24;
  let r = v.w - 24;
  if (opts.docked !== false && rt.dockRects) {
    for (const d of Object.values(rt.dockRects())) {
      if (d.side === 'left') l = Math.max(l, d.x + d.w + 24);
      else r = Math.min(r, d.x - 24);
    }
  }
  if (r - l < v.w * 0.35) {
    l = 24;
    r = v.w - 24;
  }
  const t = 104;
  const btm = v.h - 72;
  const s = rt.settings;
  const z = Math.max(s.minZoom, Math.min(opts.maxZoom ?? s.fullZoom, s.maxZoom, (r - l) / b.w, (btm - t) / b.h));
  const cam = { z, x: l + (r - l - b.w * z) / 2 - b.x * z, y: t + (btm - t - b.h * z) / 2 - b.y * z };
  if (opts.animate) rt.camera.animateTo(cam, 420);
  else rt.camera.set(cam);
}

// ---------------------------------------------------------------------------------------------- chrome parts

const pill = 'rounded-full bg-[var(--panel)] shadow-pop ring-1 ring-[var(--pline)]';
const btn =
  'focus-ring inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-full px-2.5 text-[12.5px] text-ink-2 hover:bg-paper-2 aria-pressed:bg-[var(--acc)] aria-pressed:text-[var(--accent-fg)] disabled:opacity-40 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-w-11';

function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  quiet,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  quiet?: boolean;
}) {
  return (
    <label className="flex items-center gap-1.5 text-[12px] text-ink-2">
      <span className={quiet ? 'sr-only' : undefined}>{label}</span>
      <select
        aria-label={label}
        data-pg-switch={label.toLowerCase().replace(/\s+/g, '-')}
        className="focus-ring h-8 rounded-full border border-line bg-paper px-2 text-[12px] text-ink [@media(pointer:coarse)]:h-11"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const TOOLS: { id: Tool; label: string; key: string }[] = [
  { id: 'select', label: 'Select', key: 'V' },
  { id: 'pan', label: 'Pan', key: 'H' },
  { id: 'sticky', label: 'Sticky', key: 'S' },
  { id: 'section', label: 'Section', key: 'F' },
  { id: 'text', label: 'Text', key: 'T' },
  { id: 'draw', label: 'Draw', key: 'P' },
];

function ToolDock({ tool, onTool, readOnly }: { tool: Tool; onTool: (t: Tool) => void; readOnly: boolean }) {
  return (
    <div role="toolbar" aria-label="Tools" data-pg="tool-dock" className={`${pill} flex gap-0.5 p-1`}>
      {TOOLS.filter((t) => !readOnly || t.id === 'select' || t.id === 'pan').map((t) => (
        <button
          key={t.id}
          type="button"
          title={`${t.label} (${t.key})`}
          aria-pressed={tool === t.id}
          onClick={() => onTool(t.id)}
          className={btn}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function ZoomBar({ rt, docked }: { rt: BoardRuntime | null; docked: boolean }) {
  const label = useSyncExternalStore(
    (l) => (rt ? rt.camera.subscribe(l) : () => {}),
    () => (rt ? rt.camera.label() : 100),
    () => 100,
  );
  const center = () => {
    const v = rt!.camera.viewport();
    return { x: v.w / 2, y: v.h / 2 };
  };
  return (
    <div role="group" aria-label="Zoom" data-pg="zoom" className={`${pill} flex items-center gap-0.5 p-1`}>
      <button type="button" aria-label="Zoom out" className={btn} onClick={() => rt?.camera.zoomBy(1 / 1.25, center())}>
        −
      </button>
      <button
        type="button"
        aria-label="Zoom to 100%"
        className={`${btn} w-14 tabular-nums`}
        onClick={() => rt?.camera.zoomTo(rt.settings.fullZoom, center())}
      >
        {label}%
      </button>
      <button type="button" aria-label="Zoom in" className={btn} onClick={() => rt?.camera.zoomBy(1.25, center())}>
        +
      </button>
      <button
        type="button"
        aria-label="Zoom to fit"
        className={btn}
        onClick={() => rt && fitFree(rt, null, { animate: true, docked })}
      >
        Fit
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- capability panel

function CapabilityPanel({
  rt,
  selection,
  version,
  enableByType,
  onToggle,
  onClose,
  sheet,
}: {
  rt: BoardRuntime | null;
  selection: readonly string[];
  version: number;
  enableByType: InteractionSettings['enableByType'];
  onToggle: (type: string, cap: CapCol, next: boolean) => void;
  onClose: () => void;
  sheet: boolean;
}) {
  const item = rt && selection.length === 1 ? rt.store.getItem(selection[0]!) : undefined;
  void version;
  const caps = item && rt ? rt.capsOf(item) : null;
  const def = item && rt ? rt.defOf(item.type) : undefined;
  const kinds = item && rt ? rt.kindsOf(item) : [];
  return (
    <aside
      aria-label="Capability panel"
      data-pg="cap-panel"
      className={`${sheet ? 'inset-x-2 bottom-2 max-h-[55%]' : 'bottom-20 right-3 top-16 w-[340px]'} absolute z-20 flex flex-col overflow-hidden rounded-2xl bg-[var(--panel)] shadow-pop ring-1 ring-[var(--pline)]`}
    >
      <header className="flex items-center gap-2 border-b border-line px-3 py-2">
        <h2 className="mr-auto text-[13px] font-semibold text-ink">Selected item</h2>
        <button type="button" className={btn} onClick={onClose} aria-label="Close the capability panel">
          Close
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3 text-[12.5px]">
        {!item || !caps ? (
          <p className="text-ink-2">
            {selection.length > 1
              ? `${selection.length} items selected. Select one to see its capabilities.`
              : 'Select an item to see its type, capabilities and data.'}
          </p>
        ) : (
          <>
            <dl className="grid grid-cols-[72px_1fr] gap-x-2 gap-y-1">
              <dt className="text-ink-3">Type</dt>
              <dd data-pg="cap-type" className="font-mono text-ink">
                {item.type}
              </dd>
              <dt className="text-ink-3">Title</dt>
              <dd className="text-ink">{def?.title ?? 'unregistered'}</dd>
              <dt className="text-ink-3">Kinds</dt>
              <dd className="text-ink">{kinds.join(', ') || 'none'}</dd>
              <dt className="text-ink-3">Box</dt>
              <dd className="font-mono text-ink">
                {item.x}, {item.y}, {item.w}x{item.h}
              </dd>
              <dt className="text-ink-3">State</dt>
              <dd className="text-ink">
                {[
                  item.locked && 'locked',
                  item.fold && 'folded',
                  item.dock && `docked ${item.dock.side}`,
                  item.glue && `linked (${item.glue.ax})`,
                  item.tab && `tab ${item.tab.index}`,
                  item.parent && `child of ${item.parent.id}`,
                ]
                  .filter(Boolean)
                  .join(', ') || 'plain'}
              </dd>
            </dl>
            <ul data-pg="cap-list" className="flex flex-wrap gap-1">
              {capsSummary(caps).map((c) => (
                <li key={c} className="rounded-full bg-paper-2 px-2 py-0.5 text-[11.5px] text-ink-2">
                  {c}
                </li>
              ))}
            </ul>
            <CapabilityTable
              caption="Capabilities of this type: toggle one to switch it for every item of the type"
              columns={CAP_COLUMNS.map((c) => ({ id: c, label: c }))}
              rows={[
                {
                  id: item.type,
                  label: item.type,
                  caps: Object.fromEntries(CAP_COLUMNS.map((c) => [c, enableByType[item.type]?.[c] ?? !!caps[c]])),
                },
              ]}
              onToggle={(_row, col, next) => onToggle(item.type, col as CapCol, next)}
              filterable={false}
              totals={false}
            />
            <JsonViewer label="Item" value={item} defaultDepth={2} />
          </>
        )}
      </div>
    </aside>
  );
}

// ---------------------------------------------------------------------------------------------- the page

export interface MasterBoardProps {
  /** Page switch, theme and accent from the shell. */
  shell?: ShellControls;
}

/** The board sets `position: relative` inline; this makes it fill the page. Stable, so the board does not re-render. */
const FILL = { position: 'absolute', inset: 0 } as const;

const PROFILES = [
  { value: 'unified', label: 'Unified profile' },
  { value: 'parity', label: 'Parity profile' },
] as const;

export function MasterBoard({ shell }: MasterBoardProps) {
  const fixture = useMemo(() => masterBoard(), []);
  const narrow = useMedia('(max-width: 899px)');
  // the settings bar folds into a menu earlier than the rest
  const compact = useMedia('(max-width: 1279px)');
  const coarse = useMedia('(pointer: coarse)');
  const [resetKey, setResetKey] = useState(0);
  const [profile, setProfile] = useState<'unified' | 'parity'>('unified');
  const [readOnly, setReadOnly] = useState(false);
  const [tool, setTool] = useState<Tool>('select');
  const [panel, setPanel] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [docked, setDocked] = useState(true);
  const [enableByType, setEnableByType] = useState<InteractionSettings['enableByType']>({});
  const [selection, setSelection] = useState<readonly string[]>([]);
  const [rt, setRt] = useState<BoardRuntime | null>(null);
  const [version, setVersion] = useState(0);
  const handle = useRef<PlaygroundBoardHandle>(null);
  const dockedRef = useRef(docked);
  dockedRef.current = docked && !narrow;

  const settings = useMemo<Partial<InteractionSettings>>(
    () => ({ profile, minZoom: 0.03, enableByType, touch: coarse }),
    [profile, enableByType, coarse],
  );

  // the panel follows store changes of the selected item, and undo availability
  useEffect(() => (rt ? rt.store.subscribe(() => setVersion((v) => v + 1)) : undefined), [rt]);

  const onReady = useCallback(
    (r: BoardRuntime) => {
      setRt(r);
      // for end-to-end tests and poking around in the console
      (window as unknown as { __pgMaster?: BoardRuntime }).__pgMaster = r;
      // open on the first region at a legible zoom (Fit shows the whole board); the browser lays the board out first
      requestAnimationFrame(() => {
        const first = fixture.regions[0];
        const b = first ? r.boxOf(first.id) : null;
        fitFree(r, b, { maxZoom: 1, docked: dockedRef.current });
      });
    },
    [fixture],
  );

  const jump = (id: string) => {
    const reg = fixture.regions.find((r) => r.id === id);
    const known = reg ?? JUMP_ITEMS.find((j) => j.id === id);
    if (!rt || !known) return;
    // the item may have been moved: use its current box
    const b = rt.boxOf(id) ?? reg?.box;
    if (!b) return;
    fitFree(rt, b, { maxZoom: 1, animate: true, docked: dockedRef.current });
    setMenuOpen(false);
  };

  const reset = () => {
    setResetKey((k) => k + 1);
    setRt(null);
    setSelection([]);
    setEnableByType({});
    setMenuOpen(false);
  };

  // the mini map sits right of the left dock column
  const mapLeft = useMemo(() => {
    void version;
    if (!rt?.dockRects || !docked || narrow) return 16;
    const left = Object.values(rt.dockRects()).filter((r) => r.side === 'left');
    return left.length ? Math.max(...left.map((r) => r.x + r.w)) + 12 : 16;
  }, [rt, version, docked, narrow]);

  const canUndo = !!rt?.store.canUndo?.();
  const canRedo = !!rt?.store.canRedo?.();
  void version;

  const controls: ReactNode = (
    <>
      <Select
        quiet={!compact}
        label="Jump to"
        value={'' as string}
        options={[
          { value: '', label: 'Jump to region…' },
          ...fixture.regions.map((r) => ({ value: r.id, label: r.title })),
          ...JUMP_ITEMS.filter((j) => fixture.items.some((i) => i.id === j.id)).map((j) => ({
            value: j.id,
            label: j.label,
          })),
        ]}
        onChange={(v) => v && jump(v)}
      />
      <Select quiet={!compact} label="Profile" value={profile} options={PROFILES} onChange={setProfile} />
      {shell && (
        <>
          <Select
            quiet={!compact}
            label="Theme"
            value={shell.theme}
            options={[
              { value: 'light', label: 'Light theme' },
              { value: 'dark', label: 'Dark theme' },
            ]}
            onChange={(v) => shell.setTheme(v as Theme)}
          />
          <Select
            quiet={!compact}
            label="Accent"
            value={shell.accent}
            options={[
              { value: 'blue', label: 'Blue accent' },
              { value: 'orange', label: 'Orange accent' },
            ]}
            onChange={(v) => shell.setAccent(v as Accent)}
          />
        </>
      )}
      <button type="button" className={btn} aria-pressed={readOnly} onClick={() => setReadOnly((r) => !r)}>
        Read only
      </button>
      <button type="button" className={btn} aria-pressed={docked} onClick={() => setDocked((d) => !d)}>
        Show docked
      </button>
      <button type="button" className={btn} disabled={!canUndo || readOnly} onClick={() => rt?.undo()}>
        Undo
      </button>
      <button type="button" className={btn} disabled={!canRedo || readOnly} onClick={() => rt?.redo()}>
        Redo
      </button>
      <button type="button" className={btn} onClick={reset}>
        Reset board
      </button>
      <button type="button" className={btn} aria-pressed={panel} onClick={() => setPanel((p) => !p)}>
        Capabilities
      </button>
    </>
  );

  return (
    <div
      data-pg="master"
      className="fixed inset-0 overflow-hidden bg-[var(--canvas)]"
      style={{ '--pg-map-left': `${mapLeft}px` } as CSSProperties}
    >
      <PlaygroundBoard
        key={resetKey}
        ref={handle}
        items={fixture.items}
        settings={settings}
        readOnly={readOnly}
        tool={tool}
        onToolChange={setTool}
        defaultCamera={fixture.start}
        dock={docked}
        minimap={{ autoHide: false, className: 'pg-minimap' }}
        onReady={onReady}
        onSelectionChange={setSelection}
        aria-label="Master board"
        style={FILL}
      />

      {/* top left: brand, title and pages */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-30 flex items-start gap-2">
        <nav aria-label="Playground" className={`${pill} pointer-events-auto flex items-center gap-0.5 p-1`}>
          <span className="px-2 text-[14px] font-semibold text-ink">jody-kit</span>
          <h1 className="sr-only">Master board</h1>
          {shell && !narrow
            ? shell.pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`${btn} whitespace-nowrap`}
                  aria-current={p.id === 'master' ? 'page' : undefined}
                  aria-pressed={p.id === 'master'}
                  onClick={() => shell.setPage(p.id)}
                >
                  {p.label}
                </button>
              ))
            : shell && (
                <Select
                  quiet
                  label="Page"
                  value="master"
                  options={shell.pages.map((p) => ({ value: p.id, label: p.label }))}
                  onChange={(v) => shell.setPage(v)}
                />
              )}
        </nav>
        <div className="ml-auto" />
        {compact ? (
          <button
            type="button"
            className={`${pill} ${btn} pointer-events-auto bg-[var(--panel)]`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            Settings
          </button>
        ) : (
          <div
            role="toolbar"
            aria-label="Board settings"
            data-pg="topbar"
            className={`${pill} pointer-events-auto flex items-center justify-end gap-1 whitespace-nowrap px-2 py-1`}
          >
            {controls}
          </div>
        )}
      </div>
      {compact && menuOpen && (
        <div
          role="dialog"
          aria-label="Board settings"
          data-pg="menu-sheet"
          className="absolute right-2 top-16 w-[min(360px,calc(100%-16px))] z-40 flex flex-col items-stretch gap-2 rounded-2xl bg-[var(--panel)] p-3 shadow-pop ring-1 ring-[var(--pline)] [&>*]:justify-between"
        >
          {controls}
        </div>
      )}

      {/* bottom: tools and zoom */}
      <div
        className={`pointer-events-none absolute inset-x-3 bottom-3 z-30 flex items-end gap-2 ${narrow ? 'flex-col items-center' : 'justify-center'}`}
      >
        <div className="pointer-events-auto max-w-full overflow-x-auto">
          <ToolDock tool={tool} onTool={setTool} readOnly={readOnly} />
        </div>
        <div className={`pointer-events-auto ${narrow ? '' : 'absolute bottom-0 right-0'}`}>
          <ZoomBar rt={rt} docked={docked && !narrow} />
        </div>
      </div>

      {panel && (
        <CapabilityPanel
          rt={rt}
          selection={selection}
          version={version}
          enableByType={enableByType}
          sheet={narrow}
          onClose={() => setPanel(false)}
          onToggle={(type, cap, next) => setEnableByType((e) => ({ ...e, [type]: { ...e[type], [cap]: next } }))}
        />
      )}
    </div>
  );
}
