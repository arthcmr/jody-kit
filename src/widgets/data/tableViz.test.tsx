import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Item } from '../../board/core/types';
import { mockApi } from '../../board/react/mockApi';
import { tableSize, type TableData } from '../../table';
import { createDataWidgets, dataWidgets, tableCardWidget, vizCardWidget } from './boardDefs';
import { TableCard } from './TableCard';
import { VizCard } from './VizCard';
import { sampleTable, sampleTableCard, sampleVizCard } from './tableVizSamples';
import type { TableCardItem, VizCardItem } from './tableVizDefs';

const orders = (): TableData => sampleTable(3, 6);

function Card({ initial = orders(), spy }: { initial?: TableData; spy?: (t: TableData) => void }) {
  const [t, setT] = useState(initial);
  return (
    <TableCard
      table={t}
      sized
      onChange={(n) => {
        spy?.(n);
        setT(n);
      }}
      onTitleChange={(title) => setT((p) => ({ ...p, title }))}
      onFit={() => {}}
    />
  );
}

describe('TableCard', () => {
  it('draws the app card: name, row count, grid', () => {
    render(<Card />);
    expect(screen.getByText('Orders')).toBeInTheDocument();
    expect(screen.getByText('6 rows')).toBeInTheDocument();
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fit to content' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Visualize/ })).toBeNull();
  });

  it('renames on double click and commits on Enter, never to empty', async () => {
    render(<Card />);
    await userEvent.dblClick(screen.getByText('Orders'));
    const input = screen.getByRole('textbox', { name: 'Table name' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Q1 orders{Enter}');
    expect(screen.getByText('Q1 orders')).toBeInTheDocument();
    await userEvent.dblClick(screen.getByText('Q1 orders'));
    await userEvent.clear(screen.getByRole('textbox', { name: 'Table name' }));
    await userEvent.keyboard('{Enter}');
    expect(screen.getByText('Q1 orders')).toBeInTheDocument();
  });

  it('edits a cell, adds a row and a column', async () => {
    const spy = vi.fn();
    render(<Card spy={spy} />);
    const cell = (r: number, c: number) => document.querySelector<HTMLElement>(`[data-cell="${r},${c}"]`)!;
    await userEvent.click(cell(0, 0));
    await userEvent.keyboard('Gift card{Enter}');
    expect(cell(0, 0)).toHaveTextContent('Gift card');
    await userEvent.click(screen.getByRole('button', { name: 'New row' }));
    expect(screen.getByText('7 rows')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add a column' }));
    expect(spy.mock.calls.at(-1)![0].cols).toHaveLength(7);
  });

  it('shows Fit only for a sized table of 40 rows or fewer, and Visualize only with a handler', async () => {
    const onVisualize = vi.fn();
    const { rerender } = render(<TableCard table={orders()} sized onFit={() => {}} onVisualize={onVisualize} />);
    await userEvent.click(screen.getByRole('button', { name: /Visualize/ }));
    expect(onVisualize).toHaveBeenCalled();
    rerender(<TableCard table={orders()} onFit={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Fit to content' })).toBeNull();
    rerender(<TableCard table={sampleTable(1, 41)} sized onFit={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Fit to content' })).toBeNull();
  });

  it('read only has no editing and folded shows the header only', () => {
    const { rerender } = render(<TableCard table={orders()} readOnly />);
    expect(screen.getByRole('grid')).toHaveAttribute('aria-readonly', 'true');
    rerender(<TableCard table={orders()} folded />);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.getByText('Orders')).toBeInTheDocument();
  });
});

describe('VizCard', () => {
  it('charts the table: key numbers, charts, source line and who picked', () => {
    const { container } = render(<VizCard table={sampleTable(2, 12)} />);
    expect(container.querySelector('[data-jk="auto-chart"]')).not.toBeNull();
    expect(container.querySelector('[data-jk="kpi-tile"]')).not.toBeNull();
    expect(screen.getByText('From Orders · 12 rows')).toBeInTheDocument();
    expect(screen.getByText('Picked by simple rules')).toBeInTheDocument();
  });

  it('shows the three empty states', () => {
    const { rerender } = render(<VizCard />);
    expect(screen.getByText('No data to chart yet.')).toBeInTheDocument();
    rerender(<VizCard table={null} />);
    expect(screen.getByText('The table this came from was deleted.')).toBeInTheDocument();
    rerender(<VizCard table={{ title: 'Empty', cols: sampleTable(1).cols, rows: [] }} />);
    expect(screen.getByText('The table has no rows yet.')).toBeInTheDocument();
  });

  it('switches the chart type and marks a user choice', async () => {
    const onChartChange = vi.fn();
    const t = sampleTable(2, 12);
    const { rerender, container } = render(<VizCard table={t} onChartChange={onChartChange} />);
    const group = screen.getByRole('radiogroup', { name: 'Chart type' });
    expect(within(group).getAllByRole('radio')).toHaveLength(3);
    await userEvent.click(within(group).getByRole('radio', { name: 'Line' }));
    expect(onChartChange).toHaveBeenCalledWith('line');
    rerender(<VizCard table={t} chart="line" onChartChange={onChartChange} />);
    expect(container.querySelectorAll('[data-jk="line-chart"]')).toHaveLength(1);
    expect(container.querySelector('[data-jk="bar-list"]')).toBeNull();
    expect(screen.getByText('Chosen by you')).toBeInTheDocument();
    rerender(<VizCard table={t} chart="bar" onChartChange={onChartChange} />);
    expect(container.querySelector('[data-jk="line-chart"]')).toBeNull();
    expect(container.querySelector('[data-jk="bar-list"]')).not.toBeNull();
  });

  it('disables a type the table cannot draw', () => {
    const noTime: TableData = {
      title: 'Pets',
      cols: [
        { id: 'a', name: 'Kind', kind: 'text' },
        { id: 'b', name: 'Count', kind: 'number' },
      ],
      rows: ['cat', 'dog', 'cat'].map((k, i) => ({ id: `r${i}`, cells: { a: k, b: String(i + 1) } })),
    };
    render(<VizCard table={noTime} onChartChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Line' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Bars' })).toBeEnabled();
  });

  it('marks the sentence stale and wires the footer buttons', async () => {
    const onAsk = vi.fn();
    const onSelect = vi.fn();
    render(
      <VizCard
        table={sampleTable(2, 12)}
        spec={{ kpis: [], charts: [], insight: 'Revenue is climbing.', by: 'jody' }}
        dataKey="old"
        onAskAgain={onAsk}
        onSelectSource={onSelect}
      />,
    );
    expect(screen.getByText('Revenue is climbing.')).toBeInTheDocument();
    expect(screen.getByText('(written before the table changed)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Update/ }));
    await userEvent.click(screen.getByRole('button', { name: /From Orders/ }));
    expect(onAsk).toHaveBeenCalled();
    expect(onSelect).toHaveBeenCalled();
  });
});

describe('table and viz declarations', () => {
  it('use the app type names, unique among the data widgets', () => {
    const types = dataWidgets.map((d) => d.type);
    expect(new Set(types).size).toBe(types.length);
    expect(tableCardWidget.type).toBe('table');
    expect(vizCardWidget.type).toBe('viz');
  });

  it('caps: free resize both axes with the app minimums, parity from the app table', () => {
    for (const [def, min] of [
      [tableCardWidget, { w: 320, h: 200 }],
      [vizCardWidget, { w: 360, h: 260 }],
    ] as const) {
      const item = { id: 'i', type: def.type, x: 0, y: 0, w: 400, h: 300, data: {} } as Item;
      const caps = typeof def.caps === 'function' ? def.caps(item as never) : def.caps;
      expect(caps.resize).toMatchObject({ min, aspect: 'free', sides: 'all' });
      expect(caps.move).toBe(true);
      expect(caps.dock).toEqual({}); // C2, D-97: any card docks, at its own width
      const parity = typeof def.parityCaps === 'function' ? def.parityCaps(item as never) : def.parityCaps;
      expect(parity?.resize).toMatchObject({ min });
    }
  });

  it('samples are seeded, self-contained and sized', () => {
    expect(tableCardWidget.sample(1)).toEqual(tableCardWidget.sample(1));
    expect(tableCardWidget.sample(1)).not.toEqual(tableCardWidget.sample(2));
    const s = sampleTableCard(1);
    expect(s).toMatchObject(tableSize({ cols: s.data.cols, rows: s.data.rows }));
    const v = sampleVizCard(1);
    expect(v.data.table.rows.length).toBeGreaterThan(5);
    expect(v.w).toBe(600);
  });

  it('table render: edits go through api.update, resize fits the content until sized', async () => {
    const def = createDataWidgets().find((d) => d.type === 'table')!;
    const s = def.sample(1);
    const updates: unknown[] = [];
    const patches: unknown[] = [];
    const item = { id: 't1', type: 'table', x: 0, y: 0, w: 100, h: 100, data: s.data } as unknown as TableCardItem;
    const api = mockApi(item as never);
    api.update = (d, o) => void updates.push([d, o]);
    api.patch = (p, o) => void patches.push([p, o]);
    const Render = def.render as unknown as React.ComponentType<{ item: TableCardItem; api: typeof api }>;
    render(<Render item={item} api={api} />);
    expect(patches[0]).toEqual([
      tableSize({ cols: s.data.cols as never, rows: s.data.rows as never }),
      { label: 'Fit table', undo: 'none' },
    ]);
    const cell = document.querySelector<HTMLElement>('[data-cell="0,0"]')!;
    await userEvent.click(cell);
    await userEvent.keyboard('X{Enter}');
    const [data, opts] = updates.at(-1) as [
      { rows: { cells: Record<string, string> }[] },
      { label: string; undo: string },
    ];
    expect(data.rows[0]!.cells.item).toBe('X');
    expect(opts).toEqual({ label: 'Edit cell', undo: 'step' });
  });

  it('table render keeps its size once sized by hand', () => {
    const def = tableCardWidget;
    const s = def.sample(1);
    const item = {
      id: 't1',
      type: 'table',
      x: 0,
      y: 0,
      w: 100,
      h: 100,
      data: { ...s.data, sized: true },
    } as unknown as TableCardItem;
    const api = mockApi(item as never);
    const patch = vi.fn();
    api.patch = patch;
    const Render = def.render as unknown as React.ComponentType<{ item: TableCardItem; api: typeof api }>;
    render(<Render item={item} api={api} />);
    expect(patch).not.toHaveBeenCalled();
  });

  it('viz render: inline table, linked table through tableOf, missing table, chart switch via api.update', async () => {
    const link = vi.fn((id: string) => (id === 'tb1' ? sampleTable(4, 10) : undefined));
    const act = vi.fn();
    const def = createDataWidgets({ tableOf: link, onCardAction: act }).find((d) => d.type === 'viz')!;
    const Render = def.render as unknown as React.ComponentType<{ item: VizCardItem; api: ReturnType<typeof mockApi> }>;
    const mk = (data: VizCardItem['data']) =>
      ({ id: 'v1', type: 'viz', x: 0, y: 0, w: 600, h: 500, data }) as VizCardItem;
    const updates: unknown[] = [];
    const run = (data: VizCardItem['data']) => {
      const item = mk(data);
      const api = mockApi(item as never);
      api.update = (d) => void updates.push(d);
      return render(<Render item={item} api={api as never} />);
    };
    const a = run({ src: 'tb1' });
    expect(screen.getByText('From Orders · 10 rows')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Bars' }));
    expect(updates.at(-1)).toEqual({ chart: 'bar' });
    await userEvent.click(screen.getByRole('button', { name: /From Orders/ }));
    expect(act).toHaveBeenCalledWith({ name: 'select-source', id: 'v1', src: 'tb1' }, expect.anything());
    await userEvent.click(screen.getByRole('button', { name: /Ask Jody again/ }));
    expect(act).toHaveBeenCalledWith({ name: 'ask-again', id: 'v1' }, expect.anything());
    a.unmount();
    run({ src: 'gone' });
    expect(screen.getByText('The table this came from was deleted.')).toBeInTheDocument();
  });

  it('viz render without a host: no host buttons, inline data wins over src', () => {
    const def = createDataWidgets().find((d) => d.type === 'viz')!;
    const Render = def.render as unknown as React.ComponentType<{ item: VizCardItem; api: ReturnType<typeof mockApi> }>;
    const item = {
      id: 'v1',
      type: 'viz',
      x: 0,
      y: 0,
      w: 600,
      h: 500,
      data: { table: sampleTable(1, 8), src: 'x' },
    } as VizCardItem;
    render(<Render item={item} api={mockApi(item as never)} />);
    expect(screen.queryByRole('button', { name: /Ask Jody again/ })).toBeNull();
    expect(screen.getByText('From Orders · 8 rows')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Auto' }));
  });
});
