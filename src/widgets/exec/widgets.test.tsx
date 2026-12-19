import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { mockApi } from '../../board/react/mockApi';
import type { Capabilities } from '../../board/core/types';
import { ExecHostProvider, type ExecHost } from './host';
import { count } from './format';
import type { AnyExecCardSpec, ExecView } from './types';
import { EXEC_KIND_SIZE } from './size';
import { execCardSize, execWidget, execWidgets, type ExecItem, type ExecItemData } from './widgets';
import { EXEC_CARDS } from './cards';

const NOW = Date.UTC(2026, 0, 15, 17, 41);
const item = (data: Partial<ExecItemData> = {}): ExecItem => ({
  id: 'x1',
  type: 'exec',
  x: 0,
  y: 0,
  w: 320,
  h: 270,
  by: 'you',
  born: 0,
  data: { card: 'cfo.runway', take: 0, display: 'a', ...data },
});
const runwayData = {
  cash: 10_580_000,
  burn: 642_500,
  lastMonth: { cash: 11_150_000, burn: 590_000 },
  floorMonths: 18,
  today: NOW,
  history: [],
  burnCategories: [],
  changes: [],
};
const Render = execWidget.render;
const draw = (it: ExecItem, host?: ExecHost, api = mockApi(it)) =>
  render(
    host ? (
      <ExecHostProvider value={host}>
        <Render item={it} api={api} />
      </ExecHostProvider>
    ) : (
      <Render item={it} api={api} />
    ),
  );

describe('the exec board item', () => {
  it('is one declaration with the card preset’s capabilities', () => {
    expect(execWidgets).toEqual([execWidget]);
    expect(execWidget.type).toBe('exec');
    expect(execWidget.category).toBe('data');
    const caps = (execWidget.caps as (it: ExecItem) => Capabilities)(item());
    expect(caps.move).toBeTruthy();
    expect(caps.link).toBeTruthy();
    expect(caps.fold).toBeTruthy();
    expect(caps.dock).toBeTruthy();
    expect(caps.resize && caps.resize.min).toEqual(EXEC_KIND_SIZE.stat.min);
  });

  it('the smallest size follows the kind of view the variant draws', () => {
    const caps = (execWidget.caps as (it: ExecItem) => Capabilities)(item({ take: 1, display: 'a' }));
    expect(caps.resize && caps.resize.min).toEqual(EXEC_KIND_SIZE.series.min);
    const unknown = (execWidget.caps as (it: ExecItem) => Capabilities)(item({ card: 'nope' }));
    expect(unknown.resize && unknown.resize.min).toEqual(EXEC_KIND_SIZE.stat.min);
  });

  it('creates the first registered card at the size of its first variant, and samples it', () => {
    const made = execWidget.create!({ x: 10, y: 20 });
    // whichever card the registry lists first (the persona workers add theirs), at its first variant's default size
    expect(made).toMatchObject({ x: 10, y: 20, ...execCardSize(EXEC_CARDS[0]!.id) });
    expect(made.data).toMatchObject({ take: 0, display: 'a' });
    expect(execWidget.sample()).toEqual(made.data);
  });

  it('with no host and no data it shows the card’s empty state: it works with no provider', () => {
    draw(item());
    const el = screen.getByRole('region', { name: /^Runway: / });
    expect(el.querySelector('[data-jk-part="body"]')).toHaveAttribute('data-state', 'empty');
    expect(el).toHaveTextContent('Connect a bank account and a spend source.');
  });

  it('with no host it reads the data, state, owner and sources kept on the item', () => {
    draw(item({ data: runwayData, owner: { id: 'o', name: 'Wen Lazarus' }, asOf: NOW, display: 'b' }));
    const el = screen.getByRole('region', { name: /^Runway: / });
    expect(el.querySelector('[data-jk="exec-view"]')).toHaveAttribute('data-kind', 'target');
    expect(el).toHaveTextContent('Wen Lazarus');
  });

  it('the host answers per card id: data, state, owner, sources, time and retry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const host: ExecHost = {
      dataFor: (id) => (id === 'cfo.runway' ? runwayData : undefined),
      stateFor: () => 'ready',
      ownerOf: () => ({ id: 'cfo', name: 'Wen Lazarus', role: 'CFO' }),
      sourcesOf: () => [{ id: 'bank', name: 'Bank account', category: 'bank', monogram: 'Bk' }],
      asOf: () => NOW - 60_000,
      now: () => NOW,
      timeZone: 'UTC',
      onRetry,
    };
    const { rerender } = draw(item(), host);
    const el = () => screen.getByRole('region', { name: /^Runway: / });
    expect(el()).toHaveTextContent('16.5 mo');
    expect(el()).toHaveTextContent('Wen Lazarus');
    expect(screen.getByRole('img', { name: 'Bank account' })).toBeInTheDocument();
    expect(el().querySelector('[data-jk-part="as-of"]')).toHaveTextContent('5:40 PM');
    const it2 = item();
    rerender(
      <ExecHostProvider value={{ ...host, stateFor: () => 'error' }}>
        <Render item={it2} api={mockApi(it2)} />
      </ExecHostProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledWith('cfo.runway');
  });

  it('the host can switch variants from the header, and add its own cards', async () => {
    const user = userEvent.setup();
    const onVariantChange = vi.fn();
    const view = (): ExecView => ({ kind: 'stat', value: count(7), label: 'Seven' });
    const mine: AnyExecCardSpec = {
      id: 'ceo.mine',
      persona: 'ceo',
      title: 'Mine',
      question: 'Is it mine?',
      sources: ['cards'],
      emptyText: 'Nothing yet. It comes from other cards.',
      attention: () => 'calm',
      takes: [1, 2, 3, 4].map((n) => ({
        id: `t${n}`,
        label: `Take ${n}`,
        kinds: { a: 'stat', b: 'ranked' },
        a: view,
        b: (): ExecView => ({ kind: 'ranked', rows: [] }),
      })) as unknown as AnyExecCardSpec['takes'],
    };
    draw(item({ card: 'ceo.mine' }), { specs: [mine], dataFor: () => ({}), onVariantChange });
    expect(screen.getByRole('region', { name: /^Mine: / })).toHaveTextContent('7');
    await user.click(screen.getByRole('radio', { name: 'Take 3' }));
    expect(onVariantChange).toHaveBeenCalledWith('x1', { take: 2, display: 'a' });
  });

  it('a card id this version does not know says so, quietly', () => {
    draw(item({ card: 'cfo.gone' }));
    expect(screen.getByRole('region', { name: 'cfo.gone' })).toHaveTextContent(
      'This board holds a card this version does not know (cfo.gone).',
    );
  });

  it('bad take and display values fall back to the first variant; a folded item folds the card', () => {
    const bad = item({ take: 7 as 0, display: 'z' as 'a', data: runwayData });
    draw(bad, undefined, mockApi(bad, { folded: true }));
    const el = screen.getByRole('region', { name: /^Runway: / });
    expect(el).toHaveAttribute('data-take', 'months-left');
    expect(el).toHaveAttribute('data-display', 'a');
    expect(el).toHaveAttribute('data-folded');
  });

  it('offers the four takes and the other treatment in the item menu, and writes the choice to the item', () => {
    const it0 = item({ take: 1 });
    const update = vi.fn();
    const entries = execWidget.menu!({ ...mockApi(it0), update }) as Array<{
      id: string;
      label: string;
      disabled?: boolean;
      run: () => void;
    }>;
    expect(entries.map((e) => e.label)).toEqual([
      '1. Months of cash left',
      '2. Burn, month by month',
      '3. Change since last month, and why',
      '4. When the cash runs out',
      'Show the other way (B)',
    ]);
    expect(entries[1]!.disabled).toBe(true);
    entries[3]!.run();
    expect(update).toHaveBeenLastCalledWith({ take: 3 }, { label: 'Change take' });
    entries[4]!.run();
    expect(update).toHaveBeenLastCalledWith({ display: 'b' }, { label: 'Change treatment' });
    expect(execWidget.menu!(mockApi(item({ card: 'nope' })))).toEqual([]);
  });

  it('shows a short visible caption after the title when the item has one (comparison boards)', () => {
    draw(item({ caption: 'Take 1 · A', label: 'Runway, take 1, treatment A' }));
    const el = screen.getByRole('region', { name: 'Runway, take 1, treatment A' });
    expect(el.querySelector('[data-jk-part="count"]')).toHaveTextContent('Take 1 · A');
  });

  it('draws a source card for an item with `source` (JK-72): monogram tile, name, category, status, what it feeds', () => {
    const it0 = item({
      source: {
        name: 'Mercury',
        category: 'Bank',
        monogram: 'Mc',
        status: 'Mock',
        feeds: ['Runway', 'Promise with impact'],
      },
    });
    draw(it0);
    const el = screen.getByRole('region', { name: 'Mercury, Bank, Mock' });
    expect(el).toHaveAttribute('data-jk', 'exec-source');
    expect(el.querySelector('[data-jk="connector-logo"]')).toHaveTextContent('Mc');
    expect(el.querySelector('img')).toBeNull();
    expect(el).toHaveTextContent('Feeds Runway, Promise with impact');
    expect(el).toHaveTextContent('Mock');
    expect(execWidget.menu!(mockApi(it0))).toEqual([]);
    const caps = (execWidget.caps as (i: ExecItem) => Capabilities)(it0);
    expect(caps.resize && caps.resize.min).toEqual({ w: 220, h: 120 });
  });

  it('draws a single-take card (cross-area) and offers its one take in the menu', () => {
    const it0 = item({ card: 'cross.promise-impact' });
    draw(it0);
    expect(screen.getByRole('region', { name: /^Promise with impact: / })).toHaveAttribute(
      'data-take',
      'what-it-moves',
    );
    const entries = execWidget.menu!(mockApi(it0)) as Array<{ label: string }>;
    expect(entries.map((e) => e.label)).toEqual(['1. What each promise moves', 'Show the other way (B)']);
  });
});
