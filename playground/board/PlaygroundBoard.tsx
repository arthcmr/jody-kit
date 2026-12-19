// One playground board: the kit's FullBoard (every widget, handles, context menu, selection bar, edges, mini map, zoom,
// dock sidebars) on an in-memory store with undo, a fixed clock, and synthetic services for Links and cards. Every
// instance owns its store, registry and runtime, so two of them on one page share nothing.
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  createMemoryStore,
  type BoardRuntime,
  type Camera,
  type InteractionSettings,
  type Item,
  type MemoryBoardStore,
  type Tool,
} from 'jody-kit/board';
import { FullBoard, type FullBoardProps } from 'jody-kit/board/full';
import type { LinkSetServices } from 'jody-kit/items';
import type { AnyWidgetDef } from 'jody-kit/board';
import { ChipsHostProvider, type CardsHost } from 'jody-kit/widgets';
import { FIXED_NOW, FIXED_TIME_ZONE } from 'jody-kit/fixtures';
import { useChipsState } from './chipsState';

/** Synthetic link previews after a short delay; `fail` in the URL resolves to no preview. Nothing leaves the page. */
export const demoLinkServices = (log: (m: string) => void = () => {}): LinkSetServices => ({
  fetchPreview: (url, signal) =>
    new Promise((res) => {
      const t = setTimeout(() => {
        let host = 'example.org';
        try {
          host = new URL(url).hostname;
        } catch {
          /* keep the default */
        }
        res(
          url.includes('fail')
            ? null
            : { title: `Page at ${host}`, desc: 'A synthetic preview from the playground.', site: host },
        );
      }, 400);
      signal.addEventListener('abort', () => clearTimeout(t));
    }),
  addOpenTabs: async () => [
    { url: 'https://docs.example.org/handbook', title: 'Team handbook' },
    { url: 'https://tasks.example.org/board', title: 'Sprint board' },
  ],
  openUrl: (u) => log(`open ${u}`),
  notify: log,
});

/** Chrome switches the pages pass through (FullBoard pieces). */
export type PlaygroundChrome = Pick<FullBoardProps, 'minimap' | 'zoom' | 'selectionBar' | 'edges' | 'menu' | 'dock'>;

export interface PlaygroundBoardProps extends PlaygroundChrome {
  items: readonly Item[];
  settings?: Partial<InteractionSettings>;
  readOnly?: boolean;
  tool?: Tool;
  onToolChange?: (t: Tool) => void;
  defaultCamera?: Camera;
  /** Extra declarations (replace or add by type), for scenario-only item types. */
  extraWidgets?: readonly AnyWidgetDef[];
  /** Mount the handles overlay (default true). */
  handles?: boolean;
  onReady?: (rt: BoardRuntime) => void;
  onSelectionChange?: (ids: readonly string[]) => void;
  /** Called with a message for the event log (link opened, card action...). */
  onLog?: (m: string) => void;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  /** Extra screen layers (they can use the board hooks). */
  children?: ReactNode;
}

export interface PlaygroundBoardHandle {
  runtime: BoardRuntime | null;
  store: MemoryBoardStore;
}

const TOOL_TYPES = { sticky: 'sticky', section: 'area', text: 'text', draw: 'stroke' } as const;
const clock = () => FIXED_NOW;

/** Ids of created rows, deterministic per board. */
function idMaker(prefix: string) {
  let n = 0;
  return () => `${prefix}${(++n).toString(36)}`;
}

export const PlaygroundBoard = forwardRef<PlaygroundBoardHandle, PlaygroundBoardProps>(
  function PlaygroundBoard(props, ref) {
    const {
      items,
      handles = true,
      extraWidgets,
      onReady,
      onSelectionChange,
      onLog,
      minimap = false,
      zoom = false,
      selectionBar,
      edges,
      menu,
      dock,
      ...rest
    } = props;
    // made once per board: a reset remounts the board with a new key
    const [store] = useState(() => createMemoryStore(items));
    const [runtime, setRuntime] = useState<BoardRuntime | null>(null);
    useImperativeHandle(ref, () => ({ runtime, store }), [runtime, store]);

    const logRef = useRef(onLog ?? (() => {}));
    logRef.current = onLog ?? (() => {});

    // the timer and music cards read this; "Back to the top bar" removes the card from the board
    const chips = useChipsState(
      useCallback(
        (id: string) => {
          runtime?.remove([id]);
          logRef.current(`back to the top bar ${id}`);
        },
        [runtime],
      ),
    );
    const [services] = useState(() => demoLinkServices((m) => logRef.current(m)));
    const [host] = useState<CardsHost>(() => ({
      brief: {
        onCta: (it) => logRef.current(`brief ${it.id}: call to action`),
        onAction: (it, row) => logRef.current(`brief ${it.id}: ${row.title}`),
      },
      connector: {
        onConnect: (it) => logRef.current(`connect ${it.id}`),
        onRefresh: (it) => logRef.current(`refresh ${it.id}`),
        onOpen: (it, row) => logRef.current(`open ${it.id}: ${row.title}`),
      },
      link: { onOpen: (_it, url) => logRef.current(`open ${url}`) },
    }));
    const [widgetOptions] = useState(() => ({
      data: {
        newId: idMaker('row-'),
        onAction: (a: { name: string }, api: { item: Item }) => logRef.current(`${a.name} ${api.item.id}`),
      },
      extra: extraWidgets,
    }));
    const callbacks = useMemo(
      () => ({
        onSelectionChange,
        onItemError: (id: string, err: unknown) => logRef.current(`item ${id} crashed: ${String(err)}`),
      }),
      [onSelectionChange],
    );
    return (
      <ChipsHostProvider value={chips}>
        <FullBoard
          {...rest}
          store={store}
          widgetOptions={widgetOptions as FullBoardProps['widgetOptions']}
          now={clock}
          timeZone={FIXED_TIME_ZONE}
          locale="en-US"
          linkServices={services}
          cardsHost={host}
          toolTypes={TOOL_TYPES}
          callbacks={callbacks}
          handles={handles}
          minimap={minimap}
          zoom={zoom}
          selectionBar={selectionBar}
          edges={edges}
          menu={menu}
          dock={dock}
          onReady={(rt) => {
            setRuntime(rt);
            onReady?.(rt);
          }}
        />
      </ChipsHostProvider>
    );
  },
);
