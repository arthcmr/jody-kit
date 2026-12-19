import { describe, expect, it, vi } from 'vitest';
import { useState, type ComponentType } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Item, Op } from '../../board/core/types';
import { applyOps, type BoardState } from '../../board/core/model/store';
import { byOrder } from '../../board/core/layout/rect';
import { mockApi } from '../../board/react/mockApi';
import { Frame } from './Frame';
import { templateItem } from './widgets';

/** A tiny stateful board around one container. */
function Host({
  items,
  id,
  Comp,
  onOps,
}: {
  items: Item[];
  id: string;
  Comp: ComponentType<any>;
  onOps?: (ops: Op[], label: string) => void;
}) {
  const [st, setSt] = useState<BoardState>(() => ({
    items: Object.fromEntries(items.map((i) => [i.id, i])),
    order: items.map((i) => i.id),
  }));
  const item = st.items[id]!;
  const children = Object.values(st.items)
    .filter((i) => i.parent?.id === id)
    .sort(byOrder);
  const api = mockApi(item, {
    children,
    onOps: (ops, label) => {
      onOps?.(ops, label);
      setSt((s) => applyOps(s, ops));
    },
    onChange: (next) => setSt((s) => ({ ...s, items: { ...s.items, [id]: next } })),
  });
  return <Comp item={item} api={api} />;
}

const kanban = (): Item => ({ id: 'f', ...templateItem('kanban', { x: 0, y: 0 })! }) as Item;
const card = (id: string, slot: number, order: number): Item => ({
  id,
  type: 'sticky',
  x: 0,
  y: 0,
  w: 180,
  h: 112,
  parent: { id: 'f', slot, order },
  data: {},
});

describe('Frame', () => {
  it('draws the Kanban title, labels, hints and counts', () => {
    render(<Host items={[kanban(), card('a', 0, 0), card('b', 0, 1), card('c', 2, 0)]} id="f" Comp={Frame} />);
    expect(screen.getByText('Kanban')).toBeInTheDocument();
    for (const t of ['To do', 'Doing', 'Done', 'Everything waiting', 'Keep this short', 'Shipped'])
      expect(screen.getByText(t)).toBeInTheDocument();
    const cells = document.querySelectorAll('[data-jk-part="cell"]');
    expect(cells).toHaveLength(3);
    expect(within(cells[0] as HTMLElement).getByText('2')).toBeInTheDocument();
    expect((cells[1] as HTMLElement).querySelector('[data-jk-part="count"]')).toBeNull();
  });

  it('renames a column by double-clicking its label', async () => {
    const onOps = vi.fn();
    render(<Host items={[kanban()]} id="f" Comp={Frame} onOps={onOps} />);
    await userEvent.dblClick(screen.getByRole('button', { name: 'Doing' }));
    const input = screen.getByRole('textbox', { name: 'Column name' });
    await userEvent.clear(input);
    await userEvent.type(input, 'In review{Enter}');
    expect(onOps).toHaveBeenCalledWith(
      [{ op: 'patch', id: 'f', set: {}, data: { labels: ['To do', 'In review', 'Done'] } }],
      'Rename column',
    );
    expect(screen.getByRole('button', { name: 'In review' })).toBeInTheDocument();
  });

  it('adds a column with the + and starts renaming it', async () => {
    render(<Host items={[kanban()]} id="f" Comp={Frame} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add a column' }));
    expect(document.querySelectorAll('[data-jk-part="cell"]')).toHaveLength(4);
    expect(screen.getByRole('textbox', { name: 'Column name' })).toHaveValue('New column');
  });

  it('removes a column from its menu; its cards move to the previous column', async () => {
    const onOps = vi.fn();
    render(<Host items={[kanban(), card('a', 2, 0)]} id="f" Comp={Frame} onOps={onOps} />);
    await userEvent.click(screen.getByRole('button', { name: 'Done options' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Remove column' }));
    expect(document.querySelectorAll('[data-jk-part="cell"]')).toHaveLength(2);
    const ops = onOps.mock.calls[0]![0] as Op[];
    expect(
      ops.some((o) => o.op === 'patch' && o.id === 'a' && (o.set.parent as { slot?: number } | undefined)?.slot === 1),
    ).toBe(true);
  });

  it('lights the hot cell and shows the pill', () => {
    const f = kanban();
    render(<Frame item={f as never} api={mockApi(f) as never} drop={{ slot: 2, tone: 'done' }} />);
    expect(screen.getByText('Drop to mark it done')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-hot]')).toHaveLength(1);
  });
});
