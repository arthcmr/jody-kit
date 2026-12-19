import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import type { Item } from '../../core/types';
import {
  Board,
  card,
  createMemoryStore,
  defineWidget,
  note,
  type BoardRuntime,
  type WidgetRenderProps,
} from '../index';
import { useController } from '../context';
import { BoardContextMenu } from './BoardContextMenu';
import { EdgesLayer } from './EdgesLayer';
import { MiniMap } from './MiniMap';
import { SelectionBar } from './SelectionBar';
import { ZoomControls } from './ZoomControls';
import { boardMenuEntries, withDividers } from './entries';
import { DEFAULT_CHROME_LABELS } from './labels';
import { fromMap, mapFrame, toMap } from './mapGeom';
import { placeBar, rotatedBounds, unionBox } from './place';

function View({ item }: WidgetRenderProps) {
  return <div data-card="">{String(item.data.title ?? item.data.text ?? item.id)}</div>;
}
const cardW = defineWidget({ type: 'card', title: 'Card', render: View, caps: card({ min: { w: 80, h: 60 } }) });
const stickyW = defineWidget({
  type: 'sticky',
  title: 'Sticky note',
  render: View,
  caps: note(),
  kinds: () => ['card', 'note'],
});
const edgeW = defineWidget({
  type: 'edge',
  title: 'Connector',
  render: () => null,
  caps: { move: false, resize: false },
  kinds: () => ['edge'],
});
const WIDGETS = [cardW, stickyW, edgeW];

const mk = (id: string, x: number, y: number, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'card',
  x,
  y,
  w: 200,
  h: 120,
  data: { title: id },
  ...extra,
});

const CAM = { x: 0, y: 0, z: 1 };

function setup(items: Item[], children: React.ReactNode) {
  const store = createMemoryStore(items);
  const ref = createRef<BoardRuntime>();
  const r = render(
    <Board ref={ref} store={store} widgets={WIDGETS} defaultCamera={CAM} style={{ width: 800, height: 600 }}>
      {children}
    </Board>,
  );
  return { store, rt: () => ref.current!, ...r };
}

// ------------------------------------------------------------------ pure helpers

describe('placeBar', () => {
  const view = { w: 800, h: 600 };
  const bar = { w: 200, h: 36 };
  it('sits centred above the selection when there is room', () => {
    const p = placeBar({ x: 300, y: 200, w: 200, h: 100 }, bar, view);
    expect(p).toEqual({ x: 300, y: 200 - 26 - 36, side: 'above' });
  });
  it('goes below when the top is too close, and stays inside the view', () => {
    const p = placeBar({ x: -150, y: 10, w: 200, h: 100 }, bar, view, { gap: 14 });
    expect(p.side).toBe('below');
    expect(p.y).toBe(10 + 100 + 14);
    expect(p.x).toBe(8);
  });
  it('goes to the right when neither above nor below fits, else inside', () => {
    expect(placeBar({ x: 100, y: 20, w: 200, h: 560 }, bar, view).side).toBe('right');
    expect(placeBar({ x: -10, y: -10, w: 900, h: 700 }, bar, view)).toMatchObject({ side: 'inside', y: 8 });
  });
  it('unions and rotates boxes', () => {
    expect(unionBox([null, { x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 5, w: 10, h: 20 }])).toEqual({
      x: 0,
      y: 0,
      w: 30,
      h: 25,
    });
    expect(unionBox([])).toBeNull();
    const r = rotatedBounds({ x: 0, y: 0, w: 100, h: 50, rot: 90 });
    expect(r.w).toBeCloseTo(50);
    expect(r.h).toBeCloseTo(100);
  });
});

describe('mapFrame', () => {
  it('fits shapes and the view in 220 by 140, padded by 6%', () => {
    const f = mapFrame([{ x: 0, y: 0, w: 1000, h: 500 }], { x: 0, y: 0, w: 500, h: 250 });
    const pad = 1000 * 0.06;
    expect(f.x0).toBeCloseTo(-pad);
    expect(f.k).toBeCloseTo(Math.min(220 / (1000 + 2 * pad), 140 / (500 + 2 * pad)));
    expect(f.w).toBeLessThanOrEqual(220);
    const back = fromMap(
      { x: toMap({ x: 400, y: 200, w: 0, h: 0 }, f).x, y: toMap({ x: 400, y: 200, w: 0, h: 0 }, f).y },
      f,
    );
    expect(back.x).toBeCloseTo(400);
    expect(back.y).toBeCloseTo(200);
  });
  it('keeps at least 60 by 40 and 1.5 px shapes', () => {
    const f = mapFrame([], { x: 0, y: 0, w: 10, h: 1000 });
    expect(f.w).toBeGreaterThanOrEqual(60);
    expect(toMap({ x: 0, y: 0, w: 0.01, h: 0.01 }, f).w).toBe(1.5);
  });
});

// ------------------------------------------------------------------ menu entries

describe('boardMenuEntries', () => {
  it('adds Copy and Lock to the capability list and locks in one step', () => {
    const { rt, store } = setup([mk('a', 0, 0), mk('b', 300, 0)], null);
    const entries = boardMenuEntries({
      rt: rt(),
      ids: ['a', 'b'],
      labels: DEFAULT_CHROME_LABELS,
      keymap: [],
      readOnly: false,
      commit: (ops, label) => rt().apply({ ops, label, undo: 'step', source: 'user' }),
    });
    const ids = entries.map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining(['front', 'duplicate', 'copy', 'lock', 'link', 'fold', 'delete']));
    expect(ids.indexOf('copy')).toBe(ids.indexOf('duplicate') + 1);
    act(() => entries.find((e) => e.id === 'lock')!.run());
    expect(store.getItem('a')!.locked).toBe(true);
    expect(store.getItem('b')!.locked).toBe(true);
    const again = boardMenuEntries({
      rt: rt(),
      ids: ['a'],
      labels: DEFAULT_CHROME_LABELS,
      keymap: [],
      readOnly: false,
      commit: () => {},
    });
    expect(again.find((e) => e.id === 'lock')).toMatchObject({ label: 'Unlock', checked: true });
  });
  it('puts dividers between groups', () => {
    const run = () => {};
    const out = withDividers([
      { id: 'a', label: 'A', group: 'x', run },
      { id: 'b', label: 'B', group: 'x', run },
      { id: 'c', label: 'C', group: 'y', run },
    ]);
    expect(out.map((e) => e?.id ?? '-')).toEqual(['a', 'b', '-', 'c']);
  });
});

// ------------------------------------------------------------------ context menu

describe('BoardContextMenu', () => {
  it('opens from the runtime, moves with arrows, runs a row and closes', () => {
    const { rt, store } = setup([mk('a', 0, 0)], <BoardContextMenu />);
    expect(screen.queryByRole('menu')).toBeNull();
    act(() => rt().openMenu!(['a'], { x: 40, y: 40 }));
    const menu = screen.getByRole('menu', { name: 'Context menu' });
    expect(within(menu).getByText('Card')).toBeInTheDocument();
    const rows = [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    expect(document.activeElement).toBe(rows[0]);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(rows[rows.length - 1]);
    expect(rows[rows.length - 1]).toHaveTextContent('Delete');
    fireEvent.click(rows[rows.length - 1]!);
    expect(store.getItem('a')).toBeUndefined();
    expect(screen.queryByRole('menu')).toBeNull();
  });
  it('Escape closes it and gives focus back to the board', () => {
    const { rt } = setup([mk('a', 0, 0)], <BoardContextMenu />);
    act(() => rt().openMenu!(['a'], { x: 40, y: 40 }));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(rt().root);
  });
  it('right click on an item opens it; a custom renderer gets the entries', () => {
    const seen: string[][] = [];
    const { rt, container } = setup(
      [mk('a', 0, 0)],
      <BoardContextMenu
        render={(p) => {
          seen.push(p.entries.map((e) => e.id));
          return <div data-testid="custom">{p.heading}</div>;
        }}
      />,
    );
    const el = container.querySelector('[data-jk="board-item"][data-id="a"]')!;
    fireEvent.contextMenu(el, { clientX: 50, clientY: 50 });
    expect(rt().getState().menu?.ids).toEqual(['a']);
    expect(screen.getByTestId('custom')).toHaveTextContent('Card');
    expect(seen.at(-1)).toContain('copy');
  });
});

// ------------------------------------------------------------------ selection bar

function Phase({ to }: { to: 'drag' | 'idle' }) {
  const c = useController();
  return (
    <button type="button" onClick={() => c.setState({ phase: to })}>
      phase {to}
    </button>
  );
}

describe('SelectionBar', () => {
  it('shows for the selection, locks, paints notes and hides during gestures', () => {
    const { rt, store } = setup(
      [mk('a', 100, 200), mk('b', 100, 400), mk('s', 400, 200, { type: 'sticky', data: { text: 'Hi' } })],
      <>
        <SelectionBar />
        <Phase to="drag" />
      </>,
    );
    expect(screen.queryByRole('toolbar')).toBeNull();
    act(() => rt().select(['s']));
    const bar = screen.getByRole('toolbar', { name: 'Selection' });
    fireEvent.click(within(bar).getByRole('radio', { name: 'Coral' }));
    expect(store.getItem('s')!.data).toMatchObject({ color: 'pink', colorSet: true });
    fireEvent.click(within(bar).getByRole('button', { name: 'Lock' }));
    expect(store.getItem('s')!.locked).toBe(true);
    act(() => rt().select(['a', 's']));
    // a sticky does not link (JK-15), so no Link for this pair
    expect(
      within(screen.getByRole('toolbar', { name: '2 selected' })).queryByRole('button', { name: 'Link' }),
    ).toBeNull();
    act(() => rt().select(['a', 'b']));
    const multi = screen.getByRole('toolbar', { name: '2 selected' });
    fireEvent.click(within(multi).getByRole('button', { name: 'Link' }));
    expect(store.getItem('a')!.glue?.g).toBeTruthy();
    expect(
      within(screen.getByRole('toolbar', { name: '2 selected' })).getByRole('button', { name: 'Unlink' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('phase drag'));
    expect(screen.queryByRole('toolbar', { name: '2 selected' })).toBeNull();
  });
  it('More opens the generated menu; Delete removes', () => {
    const { rt, store } = setup([mk('a', 100, 200)], <SelectionBar />);
    act(() => rt().select(['a']));
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: /Duplicate/ })).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Bring to front/ }));
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(store.getItem('a')).toBeUndefined();
  });
  it('hosts a custom bar from render', () => {
    const { rt } = setup(
      [mk('s', 100, 200, { type: 'sticky', data: {} })],
      <SelectionBar
        render={({ api }) => (api?.item.type === 'sticky' ? <div data-testid="own">own bar</div> : undefined)}
      />,
    );
    act(() => rt().select(['s']));
    expect(screen.getByTestId('own')).toBeInTheDocument();
    expect(screen.getByTestId('own').closest('[data-jk="selection-bar"]')).toHaveAttribute('data-custom');
  });
});

// ------------------------------------------------------------------ zoom, mini map, edges

describe('ZoomControls', () => {
  it('zooms in and out by 1.2 and goes to 100%', () => {
    const { rt } = setup([mk('a', 0, 0)], <ZoomControls />);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(rt().camera.get().z).toBeCloseTo(1.2);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(rt().camera.get().z).toBeCloseTo(1);
    fireEvent.click(screen.getByRole('button', { name: /Zoom to 100%/ }));
    expect(rt().camera.get().z).toBeCloseTo(0.9);
  });
  it('shows 150% at most and disables zoom in there', async () => {
    const { rt } = setup([mk('a', 0, 0)], <ZoomControls />);
    act(() => rt().camera.zoomTo(5));
    expect(await screen.findByText('150%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeDisabled();
  });
});

describe('MiniMap', () => {
  it('draws each item and the view; a press centres the view there', () => {
    const { rt, container } = setup(
      [mk('a', 0, 0), mk('b', 1000, 600)],
      <MiniMap autoHide={false} collapsible={false} />,
    );
    const map = container.querySelector('[data-jk="minimap"] svg')!;
    expect(map.querySelectorAll('.jk-minimap-shape')).toHaveLength(2);
    expect(map.querySelector('[data-jk-part="view"]')).not.toBeNull();
    const before = rt().camera.get();
    fireEvent.pointerDown(map, { clientX: 100, clientY: 60, button: 0, pointerId: 1 });
    fireEvent.pointerUp(map, { clientX: 100, clientY: 60, pointerId: 1 });
    expect(rt().camera.get()).not.toEqual(before);
  });
  it('folds into a button when collapsible', () => {
    setup([mk('a', 0, 0)], <MiniMap collapsible />);
    fireEvent.click(screen.getByRole('button', { name: 'Show the mini map' }));
    expect(screen.getByRole('group', { name: 'Mini map of the board' })).toBeInTheDocument();
  });
});

describe('EdgesLayer', () => {
  it('draws edge items under the cards, from the current boxes', () => {
    const edge: Item = { id: 'e1', type: 'edge', x: 0, y: 0, w: 0, h: 0, data: { from: 'a', to: 'b' } };
    const arrow: Item = {
      id: 'e2',
      type: 'edge',
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      data: { from: 'a', fs: 's', tx: 100, ty: 400 },
    };
    const { container, rt } = setup([mk('a', 0, 0), mk('b', 400, 0), edge, arrow], <EdgesLayer />);
    expect(container.querySelector('[data-jk="edges-host"]')).not.toBeNull();
    const world = container.querySelector('[data-jk-part="world"]')!;
    expect(world.firstElementChild).toBe(container.querySelector('[data-jk="edges-host"]'));
    const lines = container.querySelectorAll('.jk-edge');
    expect(lines).toHaveLength(2);
    const d0 = lines[0]!.querySelector('.jk-edge-line')!.getAttribute('d');
    act(() => rt().nudge(['b'], 0, 80));
    const d1 = container.querySelector('.jk-edge[data-id="e1"] .jk-edge-line')!.getAttribute('d');
    expect(d1).not.toBe(d0);
  });
});

describe('ports and resize edges agree', () => {
  const sticky = (): Item => mk('s', 100, 100, { type: 'sticky', w: 200, h: 200 });
  it('without a port layer the side middle resizes', () => {
    const { rt } = setup([sticky()], null);
    expect(rt().hitTest({ x: 304, y: 200 })).toMatchObject({ kind: 'item', id: 's', zone: 'e' });
  });
  it('with the port layer the side middle belongs to the port, the corners still resize', () => {
    const { rt } = setup([sticky()], <EdgesLayer />);
    // just outside the east side: the dot's spot, no resize edge (cursors/engine.js: a sticky's sides pull arrows)
    expect(rt().hitTest({ x: 304, y: 200 })).toBeNull();
    // just inside it: the card itself (grab), not the edge
    expect(rt().hitTest({ x: 296, y: 200 })).toMatchObject({ kind: 'item', id: 's', zone: 'body' });
    // the corners are clear of the port spots: they still resize
    expect(rt().hitTest({ x: 302, y: 102 })).toMatchObject({ kind: 'item', id: 's', zone: 'ne' });
  });
  it('a press on the side middle never starts a resize', () => {
    const { rt, container } = setup([sticky()], <EdgesLayer />);
    const root = container.querySelector('[data-jk="board"]') as HTMLElement;
    const ptr = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', x: number, y: number) =>
      fireEvent[type](root, {
        clientX: x,
        clientY: y,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        buttons: type === 'pointerUp' ? 0 : 1,
      });
    ptr('pointerMove', 296, 200);
    ptr('pointerDown', 296, 200);
    expect(rt().getState().pressed).toMatchObject({ kind: 'item', id: 's', zone: 'body' });
    for (let i = 1; i <= 4; i++) ptr('pointerMove', 296 + 10 * i, 200);
    expect(rt().getState().phase).toBe('drag');
    ptr('pointerUp', 336, 200);
    expect(rt().boxOf('s')).toMatchObject({ w: 200, h: 200 });
  });
});
