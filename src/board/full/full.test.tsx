import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Item } from '../core/types';
import { createMemoryStore } from '../react/memoryStore';
import type { BoardRuntime } from '../react/runtime';
import { FullBoard, toOverlayEntries, dayOf, type FullBoardProps } from './FullBoard';
import { DockLayer } from './DockLayer';
import { allWidgets, createAllWidgets, withLinkTiles } from './widgets';
import { execWidgets } from '../../widgets/exec/widgets';
import type { AnyWidgetDef } from '../react/defs';
import { useNow } from '../../internal/clock';

const NOW = Date.UTC(2026, 0, 15, 17, 41);

const sticky = (id: string, x: number, y: number, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'sticky',
  x,
  y,
  w: 160,
  h: 112,
  data: { text: id, color: 'butter' },
  ...extra,
});
const doc = (id: string, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'doc',
  x: 0,
  y: 0,
  w: 360,
  h: 420,
  data: { title: 'Plan', text: '# Plan\nShip it' },
  ...extra,
});
const kpi = (id: string, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'widget-kpi',
  x: 0,
  y: 0,
  w: 260,
  h: 200,
  data: { kind: 'kpi', title: 'Revenue' },
  ...extra,
});

function setup(items: Item[], props: Partial<FullBoardProps> = {}) {
  const store = createMemoryStore(items);
  let rt: BoardRuntime | null = null;
  const r = render(
    <FullBoard
      store={store}
      now={() => NOW}
      defaultCamera={{ x: 0, y: 0, z: 1 }}
      style={{ width: 1200, height: 800 }}
      onReady={(x) => (rt = x)}
      {...props}
    />,
  );
  return { store, rt: () => rt!, ...r };
}

describe('createAllWidgets', () => {
  it('holds every default unit: notes, containers, media, data widgets and cards, each type once', () => {
    const types = allWidgets.map((w) => w.type);
    for (const t of [
      'sticky',
      'text',
      'area',
      'linkset',
      'frame',
      'media',
      'edge',
      'widget',
      'widget-kpi',
      'table',
      'slack',
      'link',
      'timer',
      'music',
    ])
      expect(types).toContain(t);
    expect(new Set(types).size).toBe(types.length);
  });
  it('leaves the executive cards out by default; `extra: execWidgets` opts in (JK-70)', () => {
    expect(allWidgets.some((w) => w.type === 'exec')).toBe(false);
    const all = createAllWidgets({ extra: execWidgets as unknown as AnyWidgetDef[] });
    expect(all.filter((w) => w.type === 'exec')).toHaveLength(1);
    expect(all.length).toBe(allWidgets.length + 1);
  });
  it('lets `extra` replace a declaration by type', () => {
    const mine = { ...allWidgets.find((w) => w.type === 'sticky')!, title: 'Mine' };
    const all = createAllWidgets({ extra: [mine] });
    expect(all.find((w) => w.type === 'sticky')!.title).toBe('Mine');
    expect(all.length).toBe(allWidgets.length);
  });
  it('wraps the link card so a member of a Links card draws as its tile', () => {
    const link = allWidgets.find((w) => w.type === 'link')!;
    expect(link.render).not.toBe(withLinkTiles(link).render);
  });
});

describe('helpers', () => {
  it('maps board menu entries to overlays entries with dividers between groups', () => {
    const run = vi.fn();
    const out = toOverlayEntries([
      { id: 'a', label: 'A', group: 'one', run },
      { id: 'b', label: 'B', group: 'one', run },
      { id: 'c', label: 'C', group: 'two', danger: true, shortcut: '⌫', run },
      { id: 'd', label: 'D', group: 'two', checked: true, run },
    ]);
    expect(out.map((e) => (e && typeof e === 'object' && 'type' in e && e.type) || 'item')).toEqual([
      'item',
      'item',
      'divider',
      'item',
      'checkbox',
    ]);
    (out[0] as { onSelect: () => void }).onSelect();
    expect(run).toHaveBeenCalledTimes(1);
  });
  it('reads today in a time zone', () => {
    expect(dayOf(NOW, 'UTC')).toBe('2026-01-15');
    expect(dayOf(Date.UTC(2026, 0, 15, 3), 'America/Los_Angeles')).toBe('2026-01-14');
  });
});

describe('FullBoard', () => {
  it('mounts the board with the handles overlay and zoom controls by default, and no mini map', () => {
    const { container } = setup([sticky('s', 0, 0)]);
    expect(container.querySelector('[data-jk="board"]')).not.toBeNull();
    expect(container.querySelector('[data-jk="handles"]')).not.toBeNull();
    expect(container.querySelector('[data-jk="minimap"]')).toBeNull();
    expect(container.querySelector('[data-jk="zoom-controls"]')).not.toBeNull();
  });
  it('shows the mini map when the prop asks for it', () => {
    const { container } = setup([sticky('s', 0, 0)], { minimap: true });
    expect(container.querySelector('[data-jk="minimap"]')).not.toBeNull();
  });
  it('switches each piece off by prop', () => {
    const { container } = setup([sticky('s', 0, 0)], { handles: false, minimap: false, zoom: false });
    expect(container.querySelector('[data-jk="handles"]')).toBeNull();
    expect(container.querySelector('[data-jk="minimap"]')).toBeNull();
    expect(container.querySelector('[data-jk="zoom-controls"]')).toBeNull();
  });
  it('shows the sticky bar for a selected sticky', async () => {
    const { container, rt } = setup([sticky('s', 100, 100)]);
    act(() => rt().select(['s']));
    await waitFor(() => expect(container.querySelector('[data-jk="sticky-bar"]')).not.toBeNull());
  });
  it('draws the context menu with the overlays ContextMenu, and its entries run', async () => {
    const { rt, store } = setup([sticky('s', 100, 100)]);
    act(() => {
      rt().select(['s']);
      rt().openMenu!(['s'], { x: 120, y: 120 });
    });
    const menu = await screen.findByRole('menu');
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Duplicate/ }));
    await waitFor(() => expect(store.getOrder().length).toBe(2));
  });
  it('keeps the menu open on a press inside it', async () => {
    const { rt } = setup([sticky('s', 100, 100)], { menu: 'panel' });
    act(() => rt().openMenu!(['s'], { x: 120, y: 120 }));
    const menu = await screen.findByRole('menu');
    fireEvent.pointerDown(within(menu).getAllByRole('menuitem')[0]!, { button: 0, pointerId: 1 });
    expect(rt().getState().menu).not.toBeNull();
  });
  it('gives widgets its clock', () => {
    let seen = 0;
    function Probe() {
      seen = useNow();
      return null;
    }
    render(
      <FullBoard items={[]} now={() => NOW} style={{ width: 400, height: 300 }}>
        <Probe />
      </FullBoard>,
    );
    expect(seen).toBe(NOW);
  });
});

describe('DockLayer', () => {
  const docked = (side: 'left' | 'right', row = 0) => ({ side, col: 0, row, w: 360 });

  it('gives overlays the docked window element, so the selection ring is drawn on the window', () => {
    // regression: the handles overlay fell back to the item's canvas box and drew the ring somewhere else
    const { container, rt } = setup([doc('n', { x: 900, y: 900, dock: docked('left') })], {
      dock: { mode: 'sidebars' },
    });
    const win = container.querySelector('[data-jk="docked"][data-id="n"]');
    expect(win).not.toBeNull();
    expect(rt().elementFor('n')).toBe(win);
  });

  const panel = { mode: 'sidebars' as const, chrome: () => 'panel' as const };

  it('draws every docked card as itself at the window size (D-97); a DockPanel only when `chrome` asks', () => {
    const { container } = setup([doc('n', { dock: docked('left') }), kpi('k', { dock: docked('right') })], {
      dock: { mode: 'sidebars' },
    });
    const layer = container.querySelector('[data-jk="dock-layer"]')!;
    expect(layer.getAttribute('data-mode')).toBe('sidebars');
    expect(layer.querySelectorAll('[data-jk="sidebar"]').length).toBe(2);
    const n = layer.querySelector('[data-jk="docked"][data-id="n"]') as HTMLElement;
    expect(n.getAttribute('data-side')).toBe('left');
    expect(n.querySelector('[data-jk="dock-panel"]')).toBeNull();
    expect(n.querySelector('.jk-dock-card')).not.toBeNull();
    expect(n.style.width).not.toBe('');
    const k = layer.querySelector('[data-jk="docked"][data-id="k"]')!;
    expect(k.querySelector('[data-jk="dock-panel"]')).toBeNull();
    // docked items are not on the canvas
    expect(container.querySelector('[data-jk="board-item"][data-id="n"]')).toBeNull();
    const p = setup([doc('m', { dock: docked('left') })], { dock: panel });
    expect(p.container.querySelector('[data-jk="docked"][data-id="m"] [data-jk="dock-panel"]')).not.toBeNull();
  });
  it('renders cards with no compact view docked: a doc, a table and the timer', () => {
    const table = { id: 't', type: 'table', x: 0, y: 0, w: 420, h: 300, data: {}, dock: docked('right') } as Item;
    const timer = { id: 'c', type: 'timer', x: 0, y: 0, w: 280, h: 160, data: {}, dock: docked('right', 1) } as Item;
    const { container } = setup([doc('n', { dock: docked('left') }), table, timer], { dock: { mode: 'sidebars' } });
    for (const id of ['n', 't', 'c']) {
      const w = container.querySelector(`[data-jk="docked"][data-id="${id}"]`) as HTMLElement;
      expect(w).not.toBeNull();
      expect(w.querySelector('[data-jk="item-error"]')).toBeNull();
      expect(w.querySelector('.jk-dock-card')!.childElementCount).toBeGreaterThan(0);
    }
  });
  it('folds a panel and floats it back from its menu', async () => {
    const { container, store } = setup([doc('n', { dock: docked('left') })], { dock: panel });
    const win = container.querySelector('[data-jk="docked"][data-id="n"]') as HTMLElement;
    fireEvent.click(within(win).getByRole('button', { name: 'Collapse' }));
    expect(store.getItem('n')!.fold).toBe(true);
    fireEvent.click(within(win).getByRole('button', { name: /menu/ }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Float on the board' }));
    await waitFor(() => expect(store.getItem('n')!.dock).toBeUndefined());
  });
  it('resizes a panel through its corner handle with the keyboard', () => {
    const { container, store } = setup([doc('n', { dock: docked('left') })], { dock: panel });
    const win = container.querySelector('[data-jk="docked"][data-id="n"]') as HTMLElement;
    const handle = win.querySelector('[data-jk-part="resize-height"]') as HTMLElement;
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    expect(store.getItem('n')!.dock!.h).toBeGreaterThan(0);
  });
  it('sizes sheet windows to their content, not a fixed height', async () => {
    const { container } = setup([doc('n', { dock: { ...docked('left'), h: 300 } })], { dock: { mode: 'sheets' } });
    fireEvent.click(within(container).getByRole('button', { name: /Left dock/ }));
    const sheet = await screen.findByRole('dialog');
    const win = sheet.querySelector('[data-jk="docked"]') as HTMLElement;
    expect(win.style.height).toBe('');
  });
  it('gives the board focus after a docked window is dragged out (keyboard undo)', async () => {
    const { container, store } = setup([doc('n', { dock: docked('left') })], { dock: panel });
    const win = container.querySelector('[data-jk="docked"][data-id="n"]') as HTMLElement;
    const header = win.querySelector('[data-jk-part="header"]') as HTMLElement;
    const root = container.querySelector('[data-jk="board"]') as HTMLElement;
    expect(document.activeElement).not.toBe(root);
    root.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 1000, height: 700, right: 1000, bottom: 700, x: 0, y: 0 }) as DOMRect;
    fireEvent.pointerDown(header, { button: 0, clientX: 20, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 600, clientY: 300, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 600, clientY: 300, pointerId: 1 });
    await waitFor(() => expect(store.getItem('n')!.dock).toBeUndefined());
    expect(document.activeElement).toBe(root);
  });
  it('floats a window dropped on the board at the nearest free spot (D-97), never on a card', async () => {
    // a card already sits where the window is dropped
    const { container, store } = setup(
      [sticky('s', 500, 220, { w: 200, h: 200 }), doc('n', { w: 200, h: 200, dock: docked('left') })],
      { dock: panel },
    );
    const win = container.querySelector('[data-jk="docked"][data-id="n"]') as HTMLElement;
    const header = win.querySelector('[data-jk-part="header"]') as HTMLElement;
    const root = container.querySelector('[data-jk="board"]') as HTMLElement;
    root.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 1000, height: 700, right: 1000, bottom: 700, x: 0, y: 0 }) as DOMRect;
    fireEvent.pointerDown(header, { button: 0, clientX: 20, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 600, clientY: 300, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 600, clientY: 300, pointerId: 1 });
    await waitFor(() => expect(store.getItem('n')!.dock).toBeUndefined());
    const n = store.getItem('n')!;
    const s = store.getItem('s')!;
    const overlap = n.x < s.x + s.w && n.x + n.w > s.x && n.y < s.y + s.h && n.y + n.h > s.y;
    expect(overlap).toBe(false);
  });
  it('lifts a card with no header of its own from anywhere on it', async () => {
    const img = { id: 'i', type: 'image', x: 0, y: 0, w: 300, h: 200, data: { title: 'Sketch' }, dock: docked('left') };
    const { container, store } = setup([img as Item], { dock: { mode: 'sidebars' } });
    const win = container.querySelector('[data-jk="docked"][data-id="i"]') as HTMLElement;
    expect(win.querySelector('[data-jk-part="header"],header')).toBeNull();
    const root = container.querySelector('[data-jk="board"]') as HTMLElement;
    root.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 1000, height: 700, right: 1000, bottom: 700, x: 0, y: 0 }) as DOMRect;
    const body = win.querySelector('.jk-dock-card') as HTMLElement;
    fireEvent.pointerDown(body, { button: 0, clientX: 20, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 600, clientY: 300, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 600, clientY: 300, pointerId: 1 });
    await waitFor(() => expect(store.getItem('i')!.dock).toBeUndefined());
  });
  it('keeps the pointer on editable text in a docked card (no lift from there)', () => {
    const { container, store } = setup([doc('n', { dock: docked('left') })], { dock: { mode: 'sidebars' } });
    const win = container.querySelector('[data-jk="docked"][data-id="n"]') as HTMLElement;
    const root = container.querySelector('[data-jk="board"]') as HTMLElement;
    root.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 1000, height: 700, right: 1000, bottom: 700, x: 0, y: 0 }) as DOMRect;
    // a press on editable text keeps the pointer: dragging from it does not undock
    const field = document.createElement('textarea');
    win.querySelector('.jk-dock-card')!.appendChild(field);
    fireEvent.pointerDown(field, { button: 0, clientX: 20, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 600, clientY: 300, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 600, clientY: 300, pointerId: 1 });
    expect(store.getItem('n')!.dock).toBeDefined();
  });
  it('becomes a button per side that opens a sheet on narrow boards', async () => {
    const { container } = setup([doc('n', { dock: docked('left') }), doc('m', { dock: docked('left', 1) })], {
      dock: { mode: 'sheets' },
    });
    const open = within(container).getByRole('button', { name: 'Left dock, 2 docked' });
    fireEvent.click(open);
    const sheet = await screen.findByRole('dialog');
    expect(sheet.querySelectorAll('[data-jk="docked"]').length).toBe(2);
  });
  it('is empty with nothing docked', () => {
    const { container } = render(
      <FullBoard items={[sticky('s', 0, 0)]} style={{ width: 800, height: 600 }} dock={false}>
        <DockLayer mode="sidebars" />
      </FullBoard>,
    );
    expect(container.querySelector('[data-jk="dock-layer"]')).toBeNull();
  });
});
