import { Minus, Plus } from 'lucide-react';
import { IconChevronDown, IconShy, IconZoomFit } from '../icons';
import { cx } from '../internal/cx';
import { Menu, type MenuEntry } from '../overlays';

/** Visible strings of the zoom control. */
export interface ZoomControlLabels {
  group: string;
  zoomIn: string;
  zoomOut: string;
  fit: string;
  zoomTo100: string;
  viewOptions: string;
  shyMenu: string;
  hideShy: string;
  showShy: string;
}

const DEFAULT_LABELS: ZoomControlLabels = {
  group: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Zoom to fit',
  zoomTo100: 'Zoom to 100%',
  viewOptions: 'View options',
  shyMenu: 'Hidden cards list',
  hideShy: 'Hide shy cards',
  showShy: 'Show shy cards',
};

/** The "shy cards" switch at the left of the zoom bar: how many are hidden and a list to manage them. */
export interface ZoomShy {
  /** How many cards are marked shy. */
  count: number;
  /** True while they are hidden. */
  hidden: boolean;
  /** Called by the switch. */
  onToggle: () => void;
  /** Rows of the dropdown next to it (the list, unhide all). Without them there is no dropdown. */
  menu?: MenuEntry[];
}

export interface ZoomControlProps {
  /** Current scale: 1 is 100%. */
  zoom: number;
  /** Called by the plus button. */
  onZoomIn: () => void;
  /** Called by the minus button. */
  onZoomOut: () => void;
  /** Called by the fit button. */
  onFit: () => void;
  /** Called by "Zoom to 100%" in the view menu. Without it the row is left out. */
  onZoomTo100?: () => void;
  /** Extra rows of the view menu after the zoom steps (alignment guides, mini map). */
  viewOptions?: MenuEntry[];
  /** The shy cards switch. Without it the bar starts at the minus button. */
  shy?: ZoomShy;
  /** Visible strings. */
  labels?: Partial<ZoomControlLabels>;
  /** Classes for the bar. */
  className?: string;
}

const BTN = 'tap focus-ring grid h-[38px] w-[38px] place-items-center rounded-[10px] text-ink hover:bg-panel2';

/** The floating zoom bar (bottom right): shy switch, minus, percentage with the view menu, plus, fit. */
export function ZoomControl({
  zoom,
  onZoomIn,
  onZoomOut,
  onFit,
  onZoomTo100,
  viewOptions,
  shy,
  labels,
  className,
}: ZoomControlProps) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const pct = Math.round(zoom * 100);
  const entries: MenuEntry[] = [
    { label: L.zoomIn, kbd: '⌘ +', onSelect: onZoomIn },
    { label: L.zoomOut, kbd: '⌘ −', onSelect: onZoomOut },
    onZoomTo100 && { label: L.zoomTo100, kbd: '0', onSelect: onZoomTo100 },
    { label: L.fit, kbd: '⇧1', onSelect: onFit },
    ...(viewOptions && viewOptions.length ? (['-', ...viewOptions] as MenuEntry[]) : []),
  ];
  const shyLabel = shy ? (shy.hidden ? L.showShy : L.hideShy) : '';
  return (
    <div
      role="group"
      aria-label={L.group}
      data-jk="zoom-control"
      className={cx('jk-panel pointer-events-auto flex items-center rounded-[14px] p-[3px]', className)}
    >
      {shy && (
        <>
          <button
            type="button"
            onClick={shy.onToggle}
            aria-pressed={shy.hidden}
            aria-label={`${shyLabel}, ${shy.count}`}
            title={shyLabel}
            className={cx(
              'tap focus-ring flex h-[38px] items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] font-semibold',
              shy.hidden ? 'bg-inkp text-panel' : 'text-ink hover:bg-panel2',
            )}
          >
            <IconShy size={18} />
            <span className="tabular-nums">{shy.count}</span>
          </button>
          {shy.menu && shy.menu.length > 0 && (
            <Menu
              items={shy.menu}
              placement="top-end"
              title={L.shyMenu}
              aria-label={L.shyMenu}
              trigger={({ open: _open, ...p }) => (
                <button {...p} type="button" aria-label={L.shyMenu} className={cx(BTN, '!w-7')}>
                  <IconChevronDown size={14} />
                </button>
              )}
            />
          )}
          <span aria-hidden="true" className="mx-0.5 h-[22px] w-px bg-pline" />
        </>
      )}
      <button type="button" className={BTN} onClick={onZoomOut} aria-label={L.zoomOut}>
        <Minus size={17} />
      </button>
      <Menu
        items={entries}
        placement="top-end"
        title={L.viewOptions}
        aria-label={L.viewOptions}
        trigger={({ open, ...p }) => (
          <button
            {...p}
            type="button"
            aria-label={`Zoom ${pct}%. ${L.viewOptions}`}
            title={L.viewOptions}
            className={cx(
              'tap focus-ring h-[38px] w-[50px] rounded-[9px] text-center text-[12.5px] tabular-nums hover:bg-panel2',
              open ? 'bg-panel2 text-ink' : 'text-mute',
            )}
          >
            {pct}%
          </button>
        )}
      />
      <button type="button" className={BTN} onClick={onZoomIn} aria-label={L.zoomIn}>
        <Plus size={17} />
      </button>
      <button type="button" className={BTN} onClick={onFit} aria-label={L.fit} title={L.fit}>
        <IconZoomFit size={20} />
      </button>
    </div>
  );
}
