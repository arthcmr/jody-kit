// The whole board experience in one component: <Board> with every kit widget, the handles overlay, and the chrome
// (context menu, selection bar, edges, zoom controls, dock sidebars, and the mini map when asked), plus the providers the widgets read
// (cards host, Links services, container view, clock). Each piece can be switched off by prop. Apps that want a
// leaner board compose the same pieces from jody-kit/board, jody-kit/board/handles and friends.
import { createPortal } from 'react-dom';
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Item, MenuEntry, Op } from '../core/types';
import { freeMembers, tidyAreaOps } from '../core/layout/free';
import { Board, type BoardProps } from '../react/Board';
import { useBoardState, useCamera, useController, useSelection } from '../react/context';
import { useStoreVersion } from '../react/chrome/hooks';
import type { AnyWidgetDef } from '../react/defs';
import type { BoardRuntime } from '../react/runtime';
import {
  BoardContextMenu,
  type BoardContextMenuProps,
  type BoardMenuRenderProps,
} from '../react/chrome/BoardContextMenu';
import { EdgesLayer, type EdgesLayerProps } from '../react/chrome/EdgesLayer';
import { MiniMap, type MiniMapProps } from '../react/chrome/MiniMap';
import { SelectionBar, type SelectionBarProps } from '../react/chrome/SelectionBar';
import { ZoomControls, type ZoomControlsProps } from '../react/chrome/ZoomControls';
import { HandlesOverlay } from '../handles/HandlesOverlay';
import { ContainerViewProvider } from '../../items/containers/context';
import { SectionBar } from '../../items/containers/SectionBar';
import type { SectionData } from '../../items/containers/types';
import { LinkSetProvider, type LinkSetServices } from '../../items/containers/LinkSetServices';
import { EdgeLayer } from '../../items/media/EdgeLayer';
import { DropSlot } from '../../items/notes/DropSlot';
import { StickyBar } from '../../items/notes/StickyBar';
import { stickyBarFor } from '../../items/notes/stickyBarFor';
import { CardsHostProvider, type CardsHost } from '../../widgets/cards/host';
import { ContextMenu } from '../../overlays/ContextMenu';
import type { MenuEntry as OverlayMenuEntry } from '../../overlays/MenuParts';
import { ClockProvider, type Clock } from '../../internal/clock';
import { DockLayer, type DockLayerProps } from './DockLayer';
import { createAllWidgets, type AllWidgetsOptions } from './widgets';

/** A piece of chrome: on (default props), off, or on with these props. */
export type Piece<P> = boolean | P;

export interface FullBoardProps extends Omit<BoardProps, 'widgets' | 'overlay'> {
  /** Declarations. Default: every kit widget (`createAllWidgets`), made once per board with `widgetOptions`. */
  widgets?: readonly AnyWidgetDef[];
  /** Options for the default registry (data widget host actions, media options, extra declarations). */
  widgetOptions?: AllWidgetsOptions;
  /** Clock for relative times, "fresh" pop-ins and the calendar's today. Default the real clock. */
  now?: Clock;
  /** Time zone for clock times and today. Default the browser's. */
  timeZone?: string;
  /** Locale for clock times. */
  locale?: string;
  /** Today as 'YYYY-MM-DD' for the calendar marker. Default: from `now` in `timeZone`. */
  today?: string;
  /** Links card services (previews, open tabs, open URL, notices). Default none. */
  linkServices?: LinkSetServices;
  /** Handlers for the cards' buttons (brief, connector, link). */
  cardsHost?: CardsHost;
  /** Handles overlay (default on). */
  handles?: boolean;
  /**
   * Context menu (default on): 'overlays' draws the generated entries with the overlays ContextMenu (a portal, an
   * action sheet on phones); 'panel' uses the board's built-in panel; an object passes BoardContextMenu props.
   */
  menu?: boolean | 'overlays' | 'panel' | BoardContextMenuProps;
  /** Selection bar (default on). Stickies get the notes StickyBar. */
  selectionBar?: Piece<SelectionBarProps>;
  /** Lines and arrows, with the media unit's EdgeLayer (default on). */
  edges?: Piece<EdgesLayerProps>;
  /** Mini map. Off by default (app D-109 keeps it behind a flag): pass `true` or its props to show it. */
  minimap?: Piece<MiniMapProps>;
  /** Zoom controls (default on). */
  zoom?: Piece<ZoomControlsProps>;
  /** Dock sidebars (default on; sheets on narrow boards). */
  dock?: Piece<DockLayerProps>;
}

/** What a FullBoard ref holds. */
export interface FullBoardHandle {
  /** The board's runtime, null before mount. */
  runtime: BoardRuntime | null;
}

/** One rule for every optional piece: `undefined` means `dflt`, `false` off, `true` on with default props, an object on with those props. */
const on = <P,>(p: Piece<P> | undefined, dflt = true): P | null =>
  (p ?? dflt) === false ? null : p === true || p === undefined ? ({} as P) : (p as P);

/** 'YYYY-MM-DD' of `t` in `timeZone`. */
export function dayOf(t: number, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
  } catch {
    return new Date(t).toISOString().slice(0, 10);
  }
}

/** Board menu entries as overlays menu entries, with a divider between groups. */
export function toOverlayEntries(entries: readonly MenuEntry[]): OverlayMenuEntry[] {
  const out: OverlayMenuEntry[] = [];
  let group: string | undefined;
  entries.forEach((e, i) => {
    if (i > 0 && e.group !== group) out.push({ type: 'divider' });
    group = e.group;
    out.push(
      e.checked !== undefined
        ? {
            type: 'checkbox',
            id: e.id,
            label: e.label,
            kbd: e.shortcut,
            disabled: e.disabled,
            checked: e.checked,
            onCheckedChange: () => e.run(),
            closeOnSelect: true,
          }
        : {
            id: e.id,
            label: e.label,
            kbd: e.shortcut,
            danger: e.danger,
            disabled: e.disabled,
            onSelect: () => e.run(),
          },
    );
  });
  return out;
}

/** The overlays ContextMenu drawing a board menu (BoardContextMenu's `render`). */
export function OverlaysBoardMenu({ entries, heading, client, close }: BoardMenuRenderProps) {
  return (
    <ContextMenu
      open
      point={client}
      heading={heading}
      onOpenChange={(o) => !o && close()}
      items={toOverlayEntries(entries)}
      className="jk-board-ctx"
    />
  );
}

/** The selection bar: the notes StickyBar for a single sticky; none for a single section (it has its SectionBar). */
const barRender: SelectionBarProps['render'] = ({ api, runtime }) =>
  api && api.item.type === 'sticky' ? (
    <StickyBar {...stickyBarFor(api as unknown as Parameters<typeof stickyBarFor>[0])} />
  ) : api && runtime.capsOf(api.item).handles?.set === 'section' ? null : undefined;

/** Undo labels of the section bar's changes. */
const SECTION_TXN = { change: 'Section', tidy: 'Tidy section' };

/**
 * The SectionBar above the one selected section (overlays/OnDemand.jsx, D-99): anchored at the screen point of the
 * section's top middle, so it sits above it (pinned under the top bar when that is off screen). Hidden during a gesture,
 * while the section's name is edited and on a read-only board.
 */
export function SectionBarLayer() {
  const c = useController();
  const rt = c.rt;
  const sel = useSelection();
  const cam = useCamera();
  useStoreVersion(rt);
  const busy = useBoardState((s) => (s.phase !== 'idle' && s.phase !== 'hover') || !!s.editing);
  const it = sel.length === 1 ? rt.store.getItem(sel[0]!) : undefined;
  if (!it || it.dock || busy || c.opts().readOnly || rt.capsOf(it).handles?.set !== 'section') return null;
  const b = rt.boxOf(it.id);
  if (!b) return null;
  const rr = rt.root?.getBoundingClientRect();
  const anchor = {
    x: (rr?.left ?? 0) + cam.x + (b.x + b.w / 2) * cam.z,
    y: (rr?.top ?? 0) + cam.y + b.y * cam.z,
  };
  const id = it.id;
  const api = rt.apiFor(it);
  const write = (ops: Op[], label: string, merge = false) =>
    rt.apply({ ops, label, undo: merge ? 'merge' : 'step', source: 'user' });
  const all = (): Item[] => rt.store.getOrder().flatMap((k) => rt.store.getItem(k) ?? []);
  return (
    <SectionBar
      anchor={anchor}
      value={it.data as Pick<SectionData, 'stroke' | 'fill' | 'brain'>}
      locked={!!it.locked}
      onChange={({ locked, ...data }, live) =>
        write(
          [{ op: 'patch', id, set: locked === undefined ? {} : { locked: locked || undefined }, data }],
          SECTION_TXN.change,
          live,
        )
      }
      onRename={() => api.setEditing(true)}
      onTidy={() => write(tidyAreaOps(it, freeMembers(it, all())), SECTION_TXN.tidy)}
      onDelete={() => rt.remove([id])}
    />
  );
}

/**
 * D-95, D-97: where a note dragged onto a task lands as its step, drawn in the world under the held card
 * (`DropSlot`). Moving a step inside its own thread draws an empty slot (`reorder`); the session parts the steps.
 */
export function StepSlotLayer() {
  const c = useController();
  const nest = useBoardState((s) => (s.intent?.kind === 'nest' ? s.intent : null));
  const lead = useBoardState((s) => s.active?.[0] ?? null);
  const world = c.rt.root?.querySelector<HTMLElement>('[data-jk-part="world"]');
  if (!nest || !world) return null;
  const reorder = !!lead && c.rt.store.getItem(lead)?.parent?.id === nest.parentId;
  return createPortal(
    <div
      data-jk-part="step-slot"
      aria-hidden
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        pointerEvents: 'none',
        zIndex: 'calc(var(--z-carried, 5600) - 1)' as unknown as number,
      }}
    >
      <DropSlot rect={nest.slot} index={nest.index} reorder={reorder} />
    </div>,
    world,
  );
}

/** Feeds container items the drag intent, the zoom (in steps of 0.05), the live camera, the selection and the look. */
function ContainerBridge({
  runtime,
  today,
  children,
}: {
  runtime: BoardRuntime | null;
  today: string;
  children: ReactNode;
}) {
  const intent = useSyncExternalStore(
    (l) => (runtime ? runtime.subscribe(l) : () => {}),
    () => runtime?.getState().intent ?? null,
    () => null,
  );
  const selection = useSyncExternalStore(
    (l) => (runtime ? runtime.subscribe(l) : () => {}),
    () => runtime?.getState().selection ?? NO_IDS,
    () => NO_IDS,
  );
  const zoom = useSyncExternalStore(
    (l) => (runtime ? runtime.camera.subscribe(l) : () => {}),
    () => (runtime ? Math.round(runtime.camera.get().z * 20) / 20 : 1),
    () => 1,
  );
  const look = runtime?.settings.look;
  const camera = runtime?.camera;
  const value = useMemo(
    () => ({ intent, zoom, today, look, camera, selection }),
    [intent, zoom, today, look, camera, selection],
  );
  return <ContainerViewProvider value={value}>{children}</ContainerViewProvider>;
}

const NO_IDS: readonly string[] = [];
const NO_HOST: CardsHost = {};
const NO_SERVICES: LinkSetServices = {};
const realClock: Clock = () => Date.now();

/**
 * The full board: every kit widget, the handles overlay, context menu, selection bar, edges, zoom controls and
 * dock sidebars; the mini map joins when `minimap` is passed. Takes every <Board> prop (store or items, settings, callbacks, camera, tool) except `widgets`, which
 * defaults to the complete registry, and `overlay`, which is the handles overlay.
 */
export const FullBoard = forwardRef<FullBoardHandle, FullBoardProps>(function FullBoard(props, ref) {
  const {
    widgets: widgetsIn,
    widgetOptions,
    now = realClock,
    timeZone,
    locale,
    today: todayIn,
    linkServices = NO_SERVICES,
    cardsHost = NO_HOST,
    handles = true,
    menu = 'overlays',
    selectionBar,
    edges,
    minimap,
    zoom,
    dock,
    children,
    onReady,
    ...board
  } = props;
  const [runtime, setRuntime] = useState<BoardRuntime | null>(null);
  const nowRef = useRef(now);
  nowRef.current = now;
  const today = todayIn ?? dayOf(now(), timeZone);
  const todayRef = useRef(today);
  todayRef.current = today;
  // made once per board (row ids and handlers are per board); `widgets` replaces it
  const [ownWidgets] = useState(() =>
    createAllWidgets({
      ...widgetOptions,
      data: { now: () => nowRef.current(), timeZone, locale, ...widgetOptions?.data },
      today: () => todayRef.current,
    }),
  );
  const widgets = widgetsIn ?? ownWidgets;
  useImperativeHandle(ref, () => ({ runtime }), [runtime]);

  const menuEl =
    menu === false ? null : menu === 'panel' ? (
      <BoardContextMenu />
    ) : menu === true || menu === 'overlays' ? (
      <BoardContextMenu render={OverlaysBoardMenu} />
    ) : (
      <BoardContextMenu render={OverlaysBoardMenu} {...menu} />
    );
  const bar = on(selectionBar);
  const edgeP = on(edges);
  const map = on(minimap, false);
  const zoomP = on(zoom);
  const dockP = on(dock);

  return (
    <ClockProvider now={now}>
      <LinkSetProvider services={linkServices}>
        <CardsHostProvider value={cardsHost}>
          <ContainerBridge runtime={runtime} today={today}>
            <Board
              {...board}
              widgets={widgets}
              overlay={handles ? <HandlesOverlay /> : undefined}
              onReady={(rt) => {
                setRuntime(rt);
                onReady?.(rt);
              }}
            >
              {edgeP && <EdgesLayer render={(p) => <EdgeLayer {...p} />} {...edgeP} />}
              <StepSlotLayer />
              {dockP && <DockLayer {...dockP} />}
              {bar && <SelectionBar render={barRender} {...bar} />}
              {bar && <SectionBarLayer />}
              {map && <MiniMap {...map} />}
              {zoomP && <ZoomControls {...zoomP} />}
              {menuEl}
              {children}
            </Board>
          </ContainerBridge>
        </CardsHostProvider>
      </LinkSetProvider>
    </ClockProvider>
  );
});

/** Item types FullBoard's default registry declares (for tests and galleries). */
export const fullBoardTypes = (widgets: readonly AnyWidgetDef[] = createAllWidgets()): string[] =>
  widgets.map((w) => w.type);
