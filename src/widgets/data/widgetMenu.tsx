// The widget menu (jody-app widgets/WidgetMenu.jsx:39-57) as data for the kit Menu. Handlers are app callbacks.
import { AppWindow, Info, PanelRight, RefreshCw, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { MenuEntry } from '../../overlays';

export interface WidgetMenuLabels {
  /** Default "Refresh". */
  refresh?: string;
  /** Default "Settings". */
  settings?: string;
  /** Default "Details". */
  details?: string;
  /** Default "Dock to a sidebar". */
  dock?: string;
  /** Default "Float on the board". */
  float?: string;
  /** Default "Remove". */
  remove?: string;
}

export interface WidgetMenuCtx {
  /** The window is docked in a sidebar: the dock row becomes "Float on the board". */
  docked?: boolean;
  /** Show the dock or float row (jody-app flag `plan.dockWidgets`). Default true. */
  canDock?: boolean;
  /** Refresh the data. */
  onRefresh?: () => void;
  /** Open the widget's settings. */
  onSettings?: () => void;
  /** Open the details panel. */
  onDetails?: () => void;
  /** Dock to a sidebar (jody-app docks right). */
  onDock?: (side: 'left' | 'right') => void;
  /** Float a docked window back on the board. */
  onFloat?: () => void;
  /** Remove the widget (the app shows its own undo toast). */
  onRemove?: () => void;
  /** Row text. */
  labels?: WidgetMenuLabels;
}

const icon = (I: typeof RefreshCw, danger = false) => (
  <I size={14} aria-hidden className={danger ? undefined : 'text-ink-3'} />
);

/**
 * Menu entries in WidgetMenu.jsx order: Refresh, Settings, Details, Dock to a sidebar or Float on the board, Remove.
 * A row shows when its handler is given; the dock row also needs `canDock`.
 */
export function widgetMenuItems(ctx: WidgetMenuCtx): MenuEntry[] {
  const l = ctx.labels || {};
  const out: MenuEntry[] = [];
  if (ctx.onRefresh)
    out.push({ id: 'refresh', label: l.refresh ?? 'Refresh', icon: icon(RefreshCw), onSelect: ctx.onRefresh });
  if (ctx.onSettings)
    out.push({
      id: 'settings',
      label: l.settings ?? 'Settings',
      icon: icon(SlidersHorizontal),
      onSelect: ctx.onSettings,
    });
  if (ctx.onDetails)
    out.push({ id: 'details', label: l.details ?? 'Details', icon: icon(Info), onSelect: ctx.onDetails });
  if (ctx.canDock !== false) {
    if (ctx.docked) {
      if (ctx.onFloat)
        out.push({ id: 'float', label: l.float ?? 'Float on the board', icon: icon(AppWindow), onSelect: ctx.onFloat });
    } else if (ctx.onDock) {
      const dock = ctx.onDock;
      out.push({
        id: 'dock',
        label: l.dock ?? 'Dock to a sidebar',
        icon: icon(PanelRight),
        onSelect: () => dock('right'),
      });
    }
  }
  if (ctx.onRemove)
    out.push({
      id: 'remove',
      label: l.remove ?? 'Remove',
      icon: icon(Trash2, true),
      danger: true,
      onSelect: ctx.onRemove,
    });
  return out;
}
