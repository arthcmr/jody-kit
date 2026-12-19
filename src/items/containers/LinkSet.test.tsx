import { describe, expect, it, vi } from 'vitest';
import { createRef, useState } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Item, Op } from '../../board/core/types';
import { applyOps, type BoardState } from '../../board/core/model/store';
import { byOrder } from '../../board/core/layout/rect';
import { mockApi } from '../../board/react/mockApi';
import { Board, card, createMemoryStore, defineWidget, type BoardRuntime } from '../../board/react';
import { LinkSet } from './LinkSet';
import { LinkTile } from './LinkTile';
import { LinkSetProvider, type LinkSetServices } from './LinkSetServices';
import { linkTileView } from './LinkMember';
import { containerWidgets, linksetWidget } from './widgets';

function Host({
  items,
  onOps,
  services = {},
}: {
  items: Item[];
  onOps?: (ops: Op[], l: string) => void;
  services?: LinkSetServices;
}) {
  const [st, setSt] = useState<BoardState>(() => ({
    items: Object.fromEntries(items.map((i) => [i.id, i])),
    order: items.map((i) => i.id),
  }));
  const item = st.items['linkset-1'];
  if (!item) return <p>gone</p>;
  const children = Object.values(st.items)
    .filter((i) => i.parent?.id === item.id)
    .sort(byOrder);
  const api = mockApi(item, {
    children,
    onOps: (ops, l) => {
      onOps?.(ops, l);
      setSt((s) => applyOps(s, ops));
    },
    onChange: (next) => setSt((s) => ({ ...s, items: { ...s.items, [item.id]: next } })),
  });
  return (
    <LinkSetProvider services={services}>
      <LinkSet item={item as never} api={api as never} />
      <ul>
        {children.map((c) => (
          <li key={c.id}>{String((c.data as { url?: string }).url)}</li>
        ))}
      </ul>
    </LinkSetProvider>
  );
}

const empty = () => linksetWidget.sample(1, { x: 0, y: 0 }).slice(0, 1);

describe('LinkSet', () => {
  it('shows the header and the empty text', () => {
    render(<Host items={empty()} services={{ addOpenTabs: async () => [] }} />);
    expect(screen.getByText('Links')).toBeInTheDocument();
    expect(screen.getByText('0 links')).toBeInTheDocument();
    expect(
      screen.getByText('Drag links here, paste one with Add link, or add the tabs you have open.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add open tabs' })).toBeInTheDocument();
  });
  it('hides Add open tabs without the service', () => {
    render(<Host items={empty()} />);
    expect(screen.queryByRole('button', { name: 'Add open tabs' })).toBeNull();
  });
  it('checks the URL before adding it', async () => {
    const onOps = vi.fn();
    render(<Host items={empty()} onOps={onOps} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add link' }));
    const input = screen.getByRole('textbox', { name: 'Add link' });
    await userEvent.type(input, 'not a link{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('That is not a link');
    expect(onOps).not.toHaveBeenCalled();
    await userEvent.clear(input);
    await userEvent.type(input, 'example.org/plan{Enter}');
    expect(screen.getByText('https://example.org/plan')).toBeInTheDocument();
    expect(screen.getByText('1 link')).toBeInTheDocument();
  });
  it('switches the view and resizes the members', async () => {
    const onOps = vi.fn();
    render(<Host items={linksetWidget.sample(2)} onOps={onOps} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Compact: just the titles' }));
    const ops = onOps.mock.calls[0]![0] as Op[];
    expect(ops[0]).toEqual({ op: 'patch', id: 'linkset-1', set: {}, data: { view: 'compact' } });
    expect(ops.some((o) => o.op === 'patch' && o.set.w === 260 && o.set.h === 46)).toBe(true);
  });
  it('fetches previews for links that have none', async () => {
    const fetchPreview = vi.fn(async () => ({ title: 'Plan', desc: 'A plan', site: 'Example' }));
    render(<Host items={empty()} services={{ fetchPreview }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add link' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Add link' }), 'https://example.org/a{Enter}');
    await waitFor(() => expect(fetchPreview).toHaveBeenCalledWith('https://example.org/a', expect.any(AbortSignal)));
  });
  it('docked: compact window with its links', () => {
    const [set, ...kids] = linksetWidget.sample(3);
    const docked = {
      ...set!,
      dock: { side: 'right' as const, col: 0, row: 0, w: 420, prevView: 'gallery' },
      data: { ...set!.data, view: 'compact' },
    };
    render(<LinkSet item={docked as never} api={mockApi(docked, { children: kids, docked: true }) as never} />);
    expect(screen.getByRole('region', { name: 'Links' })).toBeInTheDocument();
    expect(document.querySelectorAll('[data-jk="link-tile"][data-view="compact"]')).toHaveLength(kids.length);
  });
});

describe('LinkSet dock and float go through the board (C2, D-94, D-97)', () => {
  const Plain = defineWidget({
    type: 'card',
    title: 'Card',
    render: () => <div>card</div>,
    caps: card({ min: { w: 40, h: 40 } }),
  });
  const plain = (id: string, x: number, y: number, extra: Partial<Item> = {}): Item => ({
    id,
    type: 'card',
    x,
    y,
    w: 200,
    h: 160,
    data: {},
    ...extra,
  });
  /** A board holding the items, and the Links set drawn with the board's own item API. */
  function setup(items: Item[]) {
    const store = createMemoryStore(items);
    const ref = createRef<BoardRuntime>();
    render(
      <Board ref={ref} store={store} widgets={[...containerWidgets, Plain]} defaultCamera={{ x: 0, y: 0, z: 1 }} />,
    );
    const root = document.querySelector('[data-jk="board"]') as HTMLElement;
    Object.defineProperty(root, 'clientWidth', { value: 1200, configurable: true });
    Object.defineProperty(root, 'clientHeight', { value: 800, configurable: true });
    const it = store.getItem('linkset-1')!;
    const kids = store
      .getOrder()
      .map((id) => store.getItem(id)!)
      .filter((x) => x.parent?.id === it.id);
    const api = { ...ref.current!.apiFor(it), children: kids };
    const u = render(<LinkSet item={it as never} api={api as never} />);
    return { store, ref, ...u };
  }
  const pick = async (scope: HTMLElement, label: RegExp) => {
    const [more] = within(scope).getAllByRole('button', { name: /More|menu/ });
    await userEvent.click(more!);
    await userEvent.click(await screen.findByRole('menuitem', { name: label }));
  };

  it('no third column from the Links menu', async () => {
    const [set, ...links] = linksetWidget.sample(2, { x: 100, y: 100 });
    const { store, container } = setup([
      set!,
      ...links,
      plain('d1', 0, 0, { dock: { side: 'left', col: 0, row: 0, w: 280 } }),
      plain('d2', 0, 0, { dock: { side: 'left', col: 1, row: 0, w: 280 } }),
    ]);
    await pick(container, /right sidebar/);
    expect(store.getItem('linkset-1')!.dock).toBeUndefined();
    // into a column that is there: docks, at the declared width, in its docked view
    await pick(container, /left sidebar/);
    expect(store.getItem('linkset-1')!.dock).toMatchObject({ side: 'left', w: 420 });
    expect(store.getItem('linkset-1')!.data.view).toBe('compact');
  });

  it('Float lands where it covers nothing', async () => {
    const [set, ...links] = linksetWidget.sample(2, { x: 0, y: 0 });
    const docked = { ...set!, dock: { side: 'right' as const, col: 0, row: 0, w: 420 } };
    // a card in the middle of the view, where a float with no rules of its own would land
    const { store, container } = setup([docked, ...links, plain('c', 400, 250, { w: 400, h: 300 })]);
    await act(async () => {});
    await pick(container, /Float/);
    const l = store.getItem('linkset-1')!;
    const c = store.getItem('c')!;
    expect(l.dock).toBeUndefined();
    expect(l.x < c.x + c.w && l.x + l.w > c.x && l.y < c.y + c.h && l.y + l.h > c.y).toBe(false);
  });
});

describe('LinkTile', () => {
  const link: Item = {
    id: 'l',
    type: 'link',
    x: 0,
    y: 0,
    w: 300,
    h: 330,
    parent: { id: 's', order: 0 },
    data: { url: 'https://www.example.org/x' },
  };
  it('falls back to the host and its letter', () => {
    render(<LinkTile item={link as never} view="gallery" />);
    expect(screen.getAllByText('example.org').length).toBeGreaterThan(0);
    expect(screen.getAllByText('E').length).toBeGreaterThan(0);
  });
  it('opens the link on click', async () => {
    const openUrl = vi.fn();
    render(<LinkTile item={link as never} view="compact" services={{ openUrl }} />);
    await userEvent.click(screen.getByText('example.org'));
    expect(openUrl).toHaveBeenCalledWith('https://www.example.org/x', expect.anything());
  });
  it('tells its view from its size', () => {
    expect(linkTileView(link)).toBe('gallery');
    expect(linkTileView({ ...link, w: 260, h: 46 })).toBe('compact');
    expect(linkTileView({ ...link, parent: undefined })).toBeNull();
  });
});
