// One widget window: the CardFrame plus the renderer its recipe names (port of jody-app widgets/host/WidgetView.jsx
// and the state logic of WidgetFrame.jsx:115-164). Everything the user does is reported through `onAction`.
import { forwardRef, type ReactNode } from 'react';
import type { MenuEntry } from '../../overlays';
import { fmtUpdated } from '../../primitives/time';
import { CardFrame } from './CardFrame';
import type { CardFrameFoldLook, CardFrameState, CardFrameVariant } from './cardFrameContext';
import type { CardFrameHeaderLabels } from './CardFrameHeader';
import type { CardFrameStateLabels } from './CardFrameStates';
import { NOT_YET_REASON, SOURCE_ASK, widgetAction, type WidgetActionHandler } from './actions';
import type { TimeFormatOptions } from './format';
import type { WidgetRecipe } from './recipe';
import {
  getRenderer,
  UnknownRenderer,
  type UnknownRendererLabels,
  type WidgetData,
  type WidgetLocal,
  type WidgetRenderer,
} from './renderers';
import { widgetSource, type WidgetLogoSources } from './sources';
import { widgetMenuItems, type WidgetMenuLabels } from './widgetMenu';
import { useClock } from '../../internal/clock';

/** `widget_data.status` in jody-app (shared/tools/widgets.js). */
export type WidgetStatus = 'ok' | 'empty' | 'disconnected' | 'error' | 'stale';

/** The frame state for a status (WidgetFrame.jsx:126-164): no record yet is loading; an error with old data shows it. */
export function frameStateOf(status: WidgetStatus | undefined, hasData: boolean): CardFrameState {
  if (!status) return 'loading';
  if (status === 'disconnected') return 'connect';
  if (status === 'empty') return 'empty';
  if (status === 'error' && !hasData) return 'error';
  return 'ready';
}

/** The header tooltip (WidgetFrame.jsx:123-124). */
export function widgetMeta(
  status: WidgetStatus | undefined,
  dataAt: number | undefined,
  hasData: boolean,
  now: number,
  tf: TimeFormatOptions = {},
): string {
  const updated = dataAt ? `updated ${fmtUpdated(dataAt, now, tf)}` : '';
  if (status === 'error' && hasData) return `couldn’t refresh, ${updated || 'showing older data'}`;
  if (status === 'stale' && updated) return `${updated}, refreshing`;
  return updated;
}

/** A tab of the window: another widget sharing this frame. */
export interface WidgetViewTab {
  id: string;
  title: string;
  /** Its renderer, for the tab's logo. */
  renderer?: string;
}

export interface WidgetViewLabels {
  /** Title when the recipe has no name. Default "Widget". */
  untitled?: string;
  header?: CardFrameHeaderLabels;
  menu?: WidgetMenuLabels;
  states?: CardFrameStateLabels;
  unknown?: UnknownRendererLabels;
}

export interface WidgetViewProps extends TimeFormatOptions {
  /** The recipe (its `renderer`, `name` and `empty` copy are read). */
  recipe?: Partial<WidgetRecipe> | null;
  /** Renderer name when there is no recipe, or to override it. */
  renderer?: string;
  /** Title when the recipe has none (`settings.title`). */
  title?: string;
  /** `widget_data.data`. */
  data?: WidgetData | null;
  /** `widget_data.status`. Undefined means no data yet (loading). */
  status?: WidgetStatus;
  /** `widget_data.data_at`, for the "updated 3m ago" tooltip. */
  dataAt?: number;
  /** Explicit body state; wins over `status`. */
  state?: CardFrameState;
  /** Fields the widget record keeps (files view and lists, dropped rows). */
  widget?: WidgetLocal;
  /** Called with every action. Nothing is dispatched here. */
  onAction?: WidgetActionHandler;
  /** Frame variant. Default `card`. */
  variant?: CardFrameVariant;
  /** Folded. */
  folded?: boolean;
  /** Fold look. Default `header`. */
  foldLook?: CardFrameFoldLook;
  /** Pop-in for a new widget. */
  fresh?: boolean;
  /** Shows the refresh spinner. */
  busy?: boolean;
  /** Tabs of the window (two or more turn the title into a tab strip). */
  tabs?: WidgetViewTab[];
  /** Open tab id. Default the first. */
  activeTab?: string;
  /** Docked: the menu offers "Float on the board". */
  docked?: boolean;
  /** Offer dock or float in the menu. Default true. */
  canDock?: boolean;
  /** Title can be renamed (reports `rename`). */
  renameable?: boolean;
  /** Fold chevron (reports `fold`). Default true. */
  foldable?: boolean;
  /** Replaces the built-in menu. */
  menu?: MenuEntry[];
  /** Signed in to Google: the connect state asks for just this source. */
  signedIn?: boolean;
  /** Replaces the connect button (the Google sign-in button when signed out). */
  connectAction?: ReactNode;
  /** The connect button shows its busy text. */
  connecting?: boolean;
  /** Checklist rows can be toggled (reports `toggle`). */
  interactive?: boolean;
  /** Add or replace renderers by name. */
  renderers?: Partial<Record<string, WidgetRenderer>>;
  /** Brand image URLs. */
  logos?: WidgetLogoSources;
  /** Current time in ms. Default: the nearest ClockProvider, else the real clock. */
  now?: number;
  /** Copy. */
  labels?: WidgetViewLabels;
  /** Extra classes on the frame. */
  className?: string;
}

/** A widget from its recipe and data: header (logo, title, source, menu, fold), state, and the renderer's body. */
export const WidgetView = forwardRef<HTMLElement, WidgetViewProps>(function WidgetView(
  {
    recipe,
    renderer: rendererProp,
    title: titleProp,
    data,
    status,
    dataAt,
    state: stateProp,
    widget,
    onAction = () => {},
    variant = 'card',
    folded = false,
    foldLook,
    fresh,
    busy,
    tabs,
    activeTab,
    docked,
    canDock,
    renameable,
    foldable = true,
    menu,
    signedIn,
    connectAction,
    connecting,
    interactive,
    renderers,
    logos,
    now: nowProp,
    labels = {},
    locale,
    timeZone,
    className,
  },
  ref,
) {
  const clock = useClock();
  const now = nowProp ?? clock();
  const name = rendererProp ?? recipe?.renderer;
  const Renderer = getRenderer(name, renderers);
  const title = recipe?.name || titleProp || labels.untitled || 'Widget';
  const hasData = data !== undefined && data !== null;
  const state = stateProp ?? frameStateOf(status, hasData);
  const src = widgetSource(name, logos);
  const connected = state !== 'connect';
  const missing = data?.missing;
  // a Google source signs in right here; anything else opens Settings (WidgetFrame.jsx:129-150)
  const ask = missing ? SOURCE_ASK[missing] : undefined;
  const reason = data?.reason && !NOT_YET_REASON.test(data.reason) ? `Google said: ${data.reason}` : undefined;
  const items =
    menu ??
    widgetMenuItems({
      docked,
      canDock,
      labels: labels.menu,
      onRefresh: () => onAction(widgetAction('refresh', undefined)),
      onSettings: () => onAction(widgetAction('settings', undefined)),
      onDetails: () => onAction(widgetAction('details', undefined)),
      onDock: (side) => onAction(widgetAction('dock', { side })),
      onFloat: () => onAction(widgetAction('float', undefined)),
      onRemove: () => onAction(widgetAction('remove', undefined)),
    });
  const showTabs = !!tabs && tabs.length > 1;
  const stateLabels: CardFrameStateLabels = {
    empty: recipe?.empty?.empty,
    connect: signedIn && ask ? ask.why : recipe?.empty?.disconnected,
    connectButton: ask ? ask.label : undefined,
    ...labels.states,
  };
  // an unknown renderer always shows its notice (WidgetView.jsx:30 forceBody)
  const bodyState: CardFrameState = Renderer ? state : 'ready';
  const fullState =
    bodyState === 'loading' || bodyState === 'error' || bodyState === 'connect' || bodyState === 'empty';

  return (
    <CardFrame
      ref={ref}
      variant={variant}
      folded={folded}
      foldLook={foldLook}
      fresh={fresh}
      label={title}
      aria-busy={busy || undefined}
      className={className}
      data-renderer={name}
    >
      <CardFrame.Header
        title={title}
        icon={src.logo(variant === 'flat' ? 20 : 22)}
        source={{ name: src.name, connected }}
        busy={busy}
        meta={widgetMeta(status, dataAt, hasData, now, { locale, timeZone }) || undefined}
        menu={items}
        onRename={renameable ? (t) => onAction(widgetAction('rename', { title: t })) : undefined}
        onToggleFold={foldable ? () => onAction(widgetAction('fold', { folded: !folded })) : undefined}
        labels={labels.header}
      >
        {showTabs ? (
          <CardFrame.Tabs
            tabs={tabs.map((t) => ({ id: t.id, title: t.title, icon: widgetSource(t.renderer, logos).logo(16) }))}
            value={activeTab ?? tabs[0]!.id}
            onChange={(id) => onAction(widgetAction('tab', { id }))}
          />
        ) : undefined}
      </CardFrame.Header>
      <CardFrame.Body
        state={fullState ? bodyState : 'ready'}
        labels={stateLabels}
        onRetry={() => onAction(widgetAction('refresh', undefined))}
        onConnect={() =>
          ask ? onAction(widgetAction('connect', { missing })) : onAction(widgetAction('settings', undefined))
        }
        connectAction={connectAction}
        connecting={connecting}
        detail={bodyState === 'connect' ? reason : undefined}
      >
        {Renderer ? (
          <Renderer
            data={data}
            widget={widget}
            onAction={onAction}
            now={now}
            locale={locale}
            timeZone={timeZone}
            interactive={interactive}
          />
        ) : (
          <UnknownRenderer renderer={name} labels={labels.unknown} />
        )}
      </CardFrame.Body>
    </CardFrame>
  );
});
