import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Circle,
  Columns2,
  ExternalLink,
  Globe,
  Monitor,
  RotateCw,
  Smartphone,
} from 'lucide-react';
import { cx } from '../../internal/cx';
import type { ItemApi } from '../../board/core/types';
import { Menu, type MenuEntry } from '../../overlays';
import { Button } from '../../primitives/Button';
import { Spinner } from '../../primitives/Spinner';
import {
  DEFAULT_DEVICE,
  DESKTOPS,
  MOBILES,
  WEB_BARS,
  deviceById,
  deviceKind,
  fit,
  groupsOf,
  hostOf,
  webUrl,
  windowFor,
  type Device,
  type Fit,
} from './devices';
import type { WebItem } from './types';

/** `ready` shows the page; `loading` adds a spinner over it; `blocked` asks permission to show sites; `error` says the page could not be shown. */
export type WebState = 'ready' | 'loading' | 'blocked' | 'error';

/** What `renderFrame` receives to draw the page in the body. */
export interface WebFrameInfo {
  /** Title for the frame (the host). */
  title: string;
  /** Device preset the page is drawn at. */
  device: Device;
  /** Scale and place of the device screen inside the body, or `null` when the page fills the body. */
  fit: Fit | null;
  /** Apply to the frame element: size, scale and position for a device preset. */
  style: CSSProperties | undefined;
  /** Apply to the frame element. */
  className: string;
  /** Call when the page finished loading to stop the reload spinner. */
  onLoad: () => void;
}

/** Visible strings of a web window, with English defaults. */
export interface WebWindowLabels {
  /** Desktop switch (default `Desktop`). */
  desktop?: string;
  /** Mobile switch (default `Mobile`). */
  mobile?: string;
  /** Name of the switch group and the size button (default `Screen` and `Screen size`). */
  screen?: string;
  screenSize?: string;
  /** Address placeholder (default `Type a web address`). */
  placeholder?: string;
  /** Address field name (default `Web address`). */
  address?: string;
  back?: string;
  forward?: string;
  reload?: string;
  /** Record button and its stop state (default `Record` and `Stop recording`). */
  record?: string;
  stopRecording?: string;
  /** Record menu rows. */
  recordWindow?: string;
  recordSplit?: string;
  /** Hint at the bottom of the record menu. */
  recordHint?: string;
  openSplit?: string;
  openTab?: string;
  /** Empty body (default `Type an address above, then Enter.`). */
  empty?: string;
  /** Blocked body text and button. */
  blocked?: string;
  allow?: string;
  /** Error body text (default `This page could not be shown here. Some sites do not allow it.`). */
  error?: string;
  /** Loading spinner name (default `Loading`). */
  loading?: string;
  /** Hint pill over a page that does not take the pointer yet, and the name of the layer (default `Click to use the page`). */
  usePage?: string;
}

const L0: Required<WebWindowLabels> = {
  desktop: 'Desktop',
  mobile: 'Mobile',
  screen: 'Screen',
  screenSize: 'Screen size',
  placeholder: 'Type a web address',
  address: 'Web address',
  back: 'Back',
  forward: 'Forward',
  reload: 'Reload',
  record: 'Record',
  stopRecording: 'Stop recording',
  recordWindow: 'Record this window',
  recordSplit: 'Open beside Jody and record it',
  recordHint: 'Hold Shift while recording to sketch with the mouse; it fades after a second.',
  openSplit: 'Open beside Jody',
  openTab: 'Open in a tab',
  empty: 'Type an address above, then Enter.',
  blocked: 'To show websites here, the browser asks once to let this app load pages from any site.',
  allow: 'Show websites on the board',
  error: 'This page could not be shown here. Some sites do not allow it.',
  loading: 'Loading',
  usePage: 'Click to use the page',
};

export interface WebWindowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The board item. `item.data.url` is the page and `item.data.device` the screen preset. */
  item: WebItem;
  /** The item's board API: `update` stores url and device, `patch` resizes the window to the device. */
  api: Pick<ItemApi<WebItem>, 'update' | 'selected'> & Partial<ItemApi<WebItem>>;
  /** Body state (default `ready`). */
  state?: WebState;
  /** Text for the `error` state, replacing the default. */
  errorText?: string;
  /** Enter in the address field with a valid http(s) address. Without it the item's `url` is updated. */
  onNavigate?: (url: string) => void;
  /** Back button handler. Back and forward show only when one of them is given. */
  onBack?: () => void;
  /** Forward button handler. */
  onForward?: () => void;
  /** Back is possible. */
  canGoBack?: boolean;
  /** Forward is possible. */
  canGoForward?: boolean;
  /** Reload button handler. Without it `data.reload` is bumped. */
  onReload?: () => void;
  /** Open in a tab; the event tells a modified click. Without it the button is hidden. */
  onOpenTab?: (url: string, e: ReactMouseEvent) => void;
  /** Open beside the app. Without it the button is hidden. */
  onOpenSplit?: (url: string) => void;
  /** Record the window or the split view. Without it the record button is hidden. */
  onRecord?: (how: 'crop' | 'split') => void;
  /** Recording is on: the button turns red and stops it. */
  recording?: boolean;
  /** Stop a recording. */
  onStopRecording?: () => void;
  /** The device was picked; the new window size is applied through `api.patch` already. */
  onDeviceChange?: (id: string, size: { w: number; h: number } | null) => void;
  /** The permission button in the `blocked` state. */
  onAllowEmbed?: () => void;
  /** Favicon address for the address row; a globe shows without it. The kit never builds this address. */
  favicon?: string;
  /** Draws the page. Default: a sandboxed iframe. Fill the body using `frame.style` and `frame.className`. */
  renderFrame?: (src: string, frame: WebFrameInfo) => ReactNode;
  /** Sandbox of the default iframe. */
  sandbox?: string;
  /** Replaces the body when an address is set (alternative to `renderFrame`). */
  children?: ReactNode;
  /** Visible strings. */
  labels?: WebWindowLabels;
}

const DEFAULT_SANDBOX =
  'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals';

/** A website on the board in a small browser window: screen preset row, address row, and the page under them. */
export const WebWindow = forwardRef<HTMLDivElement, WebWindowProps>(function WebWindow(
  {
    item,
    api,
    state = 'ready',
    errorText,
    onNavigate,
    onBack,
    onForward,
    canGoBack = true,
    canGoForward = true,
    onReload,
    onOpenTab,
    onOpenSplit,
    onRecord,
    recording = false,
    onStopRecording,
    onDeviceChange,
    onAllowEmbed,
    favicon,
    renderFrame,
    sandbox = DEFAULT_SANDBOX,
    children,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const L = { ...L0, ...labels };
  const d = item.data;
  const url = d.url || '';
  const host = hostOf(url);
  const [addr, setAddr] = useState(url);
  const [loaded, setLoaded] = useState(false);
  const [iconOk, setIconOk] = useState(true);
  useEffect(() => setAddr(url), [url]);
  useEffect(() => setLoaded(false), [url, d.reload]);
  useEffect(() => setIconOk(true), [favicon]);
  const bodyRef = useRef<HTMLDivElement>(null);
  // D-113: the page ignores the pointer until you click it once, so panning over a web window (trackpad, wheel or drag)
  // is never caught by the site. A press outside, Escape, or the window no longer being selected lets go of it again.
  const [live, setLive] = useState(false);
  const selected = !!api.selected;
  useEffect(() => {
    if (!live) return;
    const off = (e: PointerEvent) => {
      if (!(e.target instanceof Node && bodyRef.current?.contains(e.target))) setLive(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setLive(false);
    window.addEventListener('pointerdown', off, true);
    window.addEventListener('keydown', esc, true);
    return () => {
      window.removeEventListener('pointerdown', off, true);
      window.removeEventListener('keydown', esc, true);
    };
  }, [live]);
  useEffect(() => {
    if (!selected) setLive(false);
  }, [selected]);

  // the device the page is shown at, and the body's size to fit it in
  const dev = deviceById(d.device);
  const kind = deviceKind(dev.id);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = bodyRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const shown = box && dev.w ? fit(dev, box.w, box.h, kind === 'mobile' ? 16 : 0) : null;

  const pick = (id: string) => {
    const next = deviceById(id);
    const size = windowFor(next, item, WEB_BARS.address + WEB_BARS.device);
    api.update({ device: id, [deviceKind(id) === 'mobile' ? 'devMob' : 'devDesk']: id });
    if (size) api.patch?.(size, { undo: 'merge' });
    onDeviceChange?.(id, size);
  };
  const list = kind === 'mobile' ? MOBILES : DESKTOPS;
  const deviceItems: MenuEntry[] = groupsOf(list).flatMap((g) => [
    { type: 'heading' as const, id: `h-${g}`, label: g },
    ...list
      .filter((x) => x.group === g)
      .map((x) => ({
        type: 'radio' as const,
        id: x.id,
        label: x.name,
        text: x.name,
        kbd: x.w ? `${x.w} × ${x.h}` : undefined,
        checked: x.id === dev.id,
        onSelect: () => pick(x.id),
      })),
  ]);

  const go = () => {
    const u = webUrl(addr);
    if (!u) return false;
    if (onNavigate) onNavigate(u);
    else api.update({ url: u, title: hostOf(u), fresh: false, reload: Date.now() });
    setIconOk(true);
    return true;
  };
  const reload = () => (onReload ? onReload() : api.update({ reload: Date.now() }));
  const tracked = !renderFrame && !children;
  const loading = state === 'loading' || (state === 'ready' && tracked && !!url && !loaded);
  const showBar = !!(onBack || onForward);
  const frame: WebFrameInfo = {
    title: host || 'Web page',
    device: dev,
    fit: shown,
    style: shown
      ? {
          width: shown.w,
          height: shown.h,
          transform: `translate(${shown.left}px, ${shown.top}px) scale(${shown.k})`,
          borderRadius: (kind === 'mobile' ? 28 : 8) / shown.k,
        }
      : undefined,
    className: 'jk-web-frame',
    onLoad: () => setLoaded(true),
  };
  const frameAttr = shown ? { 'data-device': '' } : { 'data-fill': '' };

  let body: ReactNode;
  if (!url)
    body = (
      <div className="grid h-full place-items-center px-4 text-center text-[14px] text-[color:var(--mute)]">
        {L.empty}
      </div>
    );
  else if (state === 'blocked')
    body = (
      <div className="grid h-full place-items-center bg-[color:var(--panel)] p-6">
        <div className="max-w-[360px] text-center">
          <AppWindow size={28} className="mx-auto text-[color:var(--acc)]" />
          <p className="mb-3 mt-3 text-[14px] leading-snug text-ink-2">{L.blocked}</p>
          <Button data-nodrag variant="ink" onClick={onAllowEmbed}>
            {L.allow}
          </Button>
        </div>
      </div>
    );
  else if (state === 'error')
    body = (
      <div role="alert" className="grid h-full place-items-center bg-[color:var(--panel)] p-6">
        <div className="max-w-[360px] text-center">
          <Globe size={28} className="mx-auto text-[color:var(--mute)]" />
          <p className="mb-3 mt-3 text-[14px] leading-snug text-ink-2">{errorText ?? L.error}</p>
          {onOpenTab && (
            <Button data-nodrag onClick={(e) => onOpenTab(url, e)}>
              {L.openTab}
            </Button>
          )}
        </div>
      </div>
    );
  else if (children) body = children;
  else if (renderFrame) body = renderFrame(url, frame);
  else
    body = (
      <iframe
        key={`${url}|${d.reload || 0}`}
        src={url}
        title={frame.title}
        sandbox={sandbox}
        allow="fullscreen; clipboard-write"
        referrerPolicy="strict-origin-when-cross-origin"
        loading="lazy"
        onLoad={frame.onLoad}
        className={cx(frame.className, 'jk-webframe')}
        style={frame.style}
        {...frameAttr}
      />
    );

  return (
    <div
      ref={ref}
      data-jk="web-window"
      data-state={state}
      data-device={dev.id}
      className={cx('jk-web', className)}
      {...rest}
    >
      <div data-jk-part="device-bar" className="jk-web-bar" style={{ height: WEB_BARS.device }} title="Drag to move it">
        <div data-nodrag role="radiogroup" aria-label={L.screen} className="jk-web-seg">
          {(
            [
              ['desktop', Monitor, L.desktop],
              ['mobile', Smartphone, L.mobile],
            ] as const
          ).map(([k, Icon, label]) => (
            <button
              key={k}
              type="button"
              data-nodrag
              role="radio"
              aria-checked={kind === k}
              aria-label={label}
              title={label}
              className="focus-ring"
              onClick={() =>
                kind !== k &&
                pick(k === 'mobile' ? d.devMob || DEFAULT_DEVICE.mobile : d.devDesk || DEFAULT_DEVICE.desktop)
              }
            >
              <Icon size={15} />
            </button>
          ))}
        </div>
        <Menu
          aria-label={L.screenSize}
          placement="bottom-start"
          items={deviceItems}
          menuClassName="w-[290px] max-h-[420px] overflow-y-auto"
          trigger={({ open: _o, ...p }) => (
            <button
              type="button"
              data-nodrag
              {...p}
              className="focus-ring flex h-8 min-w-0 items-center gap-1.5 rounded-[9px] px-2 text-[13px] font-medium text-ink hover:bg-[color:var(--panel2)]"
            >
              <span className="sr-only">{L.screenSize}: </span>
              <span className="truncate">{dev.name}</span>
              {dev.w && (
                <span className="flex-none tabular-nums text-[color:var(--mute)]">
                  {dev.w} × {dev.h}
                </span>
              )}
              <ChevronDown size={14} className="flex-none text-[color:var(--mute)]" />
            </button>
          )}
        />
      </div>
      <div
        data-jk-part="address-bar"
        className="jk-web-bar"
        style={{ height: WEB_BARS.address }}
        title="Drag to move it"
      >
        {showBar && (
          <>
            <button
              type="button"
              data-nodrag
              className="jk-web-btn focus-ring"
              onClick={onBack}
              disabled={!onBack || !canGoBack}
              aria-label={L.back}
              title={L.back}
            >
              <ArrowLeft size={15} />
            </button>
            <button
              type="button"
              data-nodrag
              className="jk-web-btn focus-ring"
              onClick={onForward}
              disabled={!onForward || !canGoForward}
              aria-label={L.forward}
              title={L.forward}
            >
              <ArrowRight size={15} />
            </button>
          </>
        )}
        <span className="grid h-6 w-6 flex-none place-items-center">
          {favicon && iconOk ? (
            <img
              src={favicon}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setIconOk(false)}
              className="h-4 w-4 object-contain"
            />
          ) : (
            <Globe size={16} className="text-[color:var(--mute)]" />
          )}
        </span>
        <input
          data-nodrag
          autoFocus={!!d.fresh}
          value={addr}
          onChange={(e) => setAddr(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter' && go()) e.currentTarget.blur();
            if (e.key === 'Escape') {
              setAddr(url);
              e.currentTarget.blur();
            }
          }}
          placeholder={L.placeholder}
          aria-label={L.address}
          className="jk-web-addr"
        />
        <button
          type="button"
          data-nodrag
          className="jk-web-btn focus-ring"
          onClick={reload}
          aria-label={L.reload}
          title={L.reload}
          disabled={!url}
        >
          <RotateCw size={15} className={loading ? 'jk-web-spin' : undefined} />
        </button>
        {onRecord &&
          (recording ? (
            <button
              type="button"
              data-nodrag
              data-recording
              className="jk-web-btn focus-ring"
              onClick={onStopRecording}
              aria-label={L.stopRecording}
              title={L.stopRecording}
            >
              <Circle size={14} fill="currentColor" />
            </button>
          ) : (
            <Menu
              aria-label={L.record}
              items={[
                { label: L.recordWindow, onSelect: () => onRecord('crop') },
                { label: L.recordSplit, onSelect: () => onRecord('split') },
                {
                  type: 'heading',
                  label: (
                    <span className="block max-w-[240px] whitespace-normal text-[12px] font-normal leading-snug">
                      {L.recordHint}
                    </span>
                  ),
                },
              ]}
              trigger={({ open: _o, ...p }) => (
                <button
                  type="button"
                  data-nodrag
                  {...p}
                  className="jk-web-btn focus-ring"
                  aria-label={L.record}
                  title={L.record}
                  disabled={!url}
                >
                  <Circle size={14} />
                </button>
              )}
            />
          ))}
        {onOpenSplit && (
          <button
            type="button"
            data-nodrag
            className="jk-web-btn focus-ring"
            onClick={() => url && onOpenSplit(url)}
            aria-label={L.openSplit}
            title={L.openSplit}
            disabled={!url}
          >
            <Columns2 size={15} />
          </button>
        )}
        {onOpenTab && (
          <button
            type="button"
            data-nodrag
            className="jk-web-btn focus-ring"
            onClick={(e) => url && onOpenTab(url, e)}
            aria-label={L.openTab}
            title={L.openTab}
            disabled={!url}
          >
            <ExternalLink size={15} />
          </button>
        )}
      </div>
      <div
        ref={bodyRef}
        data-jk-part="body"
        data-responsive={dev.w ? undefined : ''}
        data-live={live ? '' : undefined}
        className="jk-web-body"
        aria-busy={loading}
      >
        {body}
        {url && (state === 'ready' || state === 'loading') && !live && (
          <div data-jk-part="use-page" className="jk-web-use" onClick={(e) => (e.stopPropagation(), setLive(true))}>
            <span className="jk-web-use-hint">{L.usePage}</span>
          </div>
        )}
        {state === 'loading' && url && (
          <div
            data-jk-part="loading"
            className="absolute inset-0 grid place-items-center bg-[color:var(--panel)]/60 text-[color:var(--mute)]"
          >
            <Spinner label={L.loading} />
          </div>
        )}
      </div>
    </div>
  );
});
