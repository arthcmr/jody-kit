// The built-in right-click menu. The board already decides when a menu is asked for (right click on an item, the
// Menu key, Shift+F10) and stores it in SessionState.menu; this layer draws it from the generated entries.
import { useCallback, type ReactNode } from 'react';
import type { MenuEntry, Point } from '../../core/types';
import { useController, useSessionSlice } from '../context';
import type { BoardRuntime } from '../runtime';
import { ChromeMenu, type MenuCloseReason } from './ChromeMenu';
import { boardMenuEntries, menuHeading } from './entries';
import { chromeLabels, type ChromeLabels } from './labels';
import { chromeZ } from './isolate';

/** What a custom menu renderer gets (for example to draw the overlays ContextMenu instead of the built-in panel). */
export interface BoardMenuRenderProps {
  /** Generated entries (capabilities, the widgets' own, the app's), in display order. */
  entries: MenuEntry[];
  /** The item's kind, or "3 selected". */
  heading: string;
  ids: readonly string[];
  /** Where it was asked for, px relative to the board root. */
  at: Point;
  /** The same point in viewport coordinates (for menus that position themselves fixed). */
  client: Point;
  close(): void;
  runtime: BoardRuntime;
}

export interface BoardContextMenuProps {
  /** Extra entries after the generated ones (before Delete). */
  extra?: (ids: readonly string[]) => MenuEntry[];
  /** Change the generated list (reorder, drop, rename). */
  filter?: (entries: MenuEntry[], ids: readonly string[]) => MenuEntry[];
  /** Draw the menu yourself; default is the built-in panel. */
  render?: (props: BoardMenuRenderProps) => ReactNode;
  /** Visible strings. */
  labels?: Partial<ChromeLabels>;
  /** Classes for the panel. */
  className?: string;
}

/**
 * The board's context menu: mount it as a child of <Board>. Entries come from the selection's capabilities (copy,
 * duplicate, lock, link and unlink, dock and float, fold, bring to front, put in a section, delete) plus each
 * widget's `menu` and the app's `callbacks.menu`. Fully keyboard driven; Escape returns focus to the board.
 */
export function BoardContextMenu({ extra, filter, render, labels: labelsIn, className }: BoardContextMenuProps) {
  const c = useController();
  const menu = useSessionSlice(c, (s) => s.menu ?? null);
  const L = chromeLabels(labelsIn);
  const close = useCallback(
    (reason: MenuCloseReason | 'api' = 'api') => {
      c.rt.closeMenu();
      // keyboard closes give focus back to the board, so arrows and the Menu key keep working
      if (reason !== 'outside' && reason !== 'api') c.rt.root?.focus({ preventScroll: true });
    },
    [c],
  );
  if (!menu || !menu.ids.length) return null;
  const o = c.opts();
  let entries = boardMenuEntries({
    rt: c.rt,
    ids: menu.ids,
    labels: L,
    keymap: o.keymap,
    readOnly: o.readOnly,
    commit: (ops, label) => c.commit(ops, label),
  });
  if (extra) {
    const more = extra(menu.ids);
    const del = entries.findIndex((e) => e.id === 'delete');
    if (del < 0) entries.push(...more);
    else entries.splice(del, 0, ...more);
  }
  if (filter) entries = filter(entries, menu.ids);
  if (!entries.length) return null;
  const heading = menuHeading(c.rt, menu.ids, L);
  if (render) {
    const r = c.rt.root?.getBoundingClientRect();
    return (
      <>
        {render({
          entries,
          heading,
          ids: menu.ids,
          at: menu.at,
          client: { x: (r?.left ?? 0) + menu.at.x, y: (r?.top ?? 0) + menu.at.y },
          close: () => close('api'),
          runtime: c.rt,
        })}
      </>
    );
  }
  return (
    <ChromeMenu
      key={`${menu.at.x},${menu.at.y},${menu.ids.join(',')}`}
      entries={entries}
      heading={heading}
      label={L.menu}
      at={menu.at}
      bounds={c.cam.viewport()}
      onClose={close}
      className={className}
      style={{ zIndex: chromeZ('--z-menu'), width: 250 }}
    />
  );
}
