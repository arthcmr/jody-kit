import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ClockProvider } from '../../internal/clock';
import { execCard } from './cards';
import type { RunwayData } from './cards/cfo';
import { ExecCard } from './ExecCard';
import { count, money } from './format';
import { defineExecCard } from './spec';
import type { ExecSource, ExecView } from './types';

const NOW = Date.UTC(2026, 0, 15, 17, 41);
const runway = execCard('cfo.runway')!;
const data = (over: Partial<RunwayData> = {}): RunwayData => ({
  cash: 10_580_000,
  burn: 642_500,
  lastMonth: { cash: 11_150_000, burn: 590_000 },
  floorMonths: 18,
  today: NOW,
  history: [
    { label: 'Dec', t: Date.UTC(2025, 11, 15), cash: 11_150_000, burn: 590_000, parts: [1, 2] },
    { label: 'Jan', t: Date.UTC(2026, 0, 15), cash: 10_580_000, burn: 642_500, parts: [2, 3] },
  ],
  burnCategories: ['Payroll', 'Other'],
  changes: [{ id: 'hiring', label: 'Four engineers approved', burnDelta: 80_000 }],
  ...over,
});
const owner = { id: 'cfo', name: 'Wen Lazarus', role: 'CFO' };
const sources: ExecSource[] = [
  { id: 'bank', name: 'Bank account', category: 'bank', monogram: 'Bk' },
  { id: 'spend', name: 'Spend tool', category: 'spend', monogram: 'Sp' },
];
const frame = () => screen.getByRole('region', { name: /^Runway: / });

describe('ExecCard', () => {
  it('draws the tile frame, the take as subtitle, the display of the variant and the provenance row', () => {
    render(
      <ExecCard
        spec={runway}
        data={data()}
        owner={owner}
        sources={sources}
        asOf={NOW - 13 * 60_000}
        now={NOW}
        timeZone="America/Los_Angeles"
      />,
    );
    const el = frame();
    expect(el).toHaveAttribute('data-variant', 'tile');
    expect(el).toHaveAttribute('data-jk-exec', 'cfo.runway');
    expect(el).toHaveAttribute('data-take', 'months-left');
    expect(el).toHaveAttribute('data-display', 'a');
    expect(el.querySelector('[data-jk-part="subtitle"]')).toHaveTextContent('Months of cash left');
    expect(el.querySelector('[data-jk-part="header"]')).toHaveAttribute('title', runway.question);
    expect(el.querySelector('[data-jk="exec-view"]')).toHaveAttribute('data-kind', 'stat');
    expect(el).toHaveTextContent('16.5 mo');
    const prov = el.querySelector('[data-jk="provenance-row"]')!;
    expect(prov).toHaveTextContent('Wen Lazarus');
    expect(prov).toHaveTextContent('As of 9:28 AM');
    expect(screen.getByRole('img', { name: 'Bank account' })).toHaveTextContent('Bk');
    // no logo is drawn by the kit
    expect(el.querySelector('img')).toBeNull();
  });

  it('draws the other take and treatment when asked', () => {
    const { rerender } = render(<ExecCard spec={runway} data={data()} take={0} display="b" now={NOW} />);
    expect(frame().querySelector('[data-jk="exec-view"]')).toHaveAttribute('data-kind', 'target');
    rerender(<ExecCard spec={runway} data={data()} take={2} display="b" now={NOW} />);
    expect(frame().querySelector('[data-jk="exec-view"]')).toHaveAttribute('data-kind', 'split');
    expect(frame()).toHaveAttribute('data-take', 'change-and-cause');
    expect(frame().querySelector('[data-jk="provenance-row"]')).toBeNull();
    // the accessible name is the title and the take, or the one given
    expect(frame()).toHaveAccessibleName('Runway: Change since last month, and why');
    rerender(<ExecCard spec={runway} data={data()} label="Runway, variant 6" now={NOW} />);
    expect(screen.getByRole('region', { name: 'Runway, variant 6' })).toBeInTheDocument();
  });

  it('is calm when nothing is off, and asks for attention in words and colour when the rule says so', () => {
    const { rerender } = render(
      <ExecCard
        spec={runway}
        data={data({ cash: 12_000_000, burn: 600_000, lastMonth: { cash: 12_000_000, burn: 600_000 } })}
        now={NOW}
      />,
    );
    expect(frame()).not.toHaveAttribute('data-attention');
    expect(screen.queryByText('Watch')).toBeNull();
    rerender(<ExecCard spec={runway} data={data()} now={NOW} />);
    expect(frame()).toHaveAttribute('data-attention', 'watch');
    expect(screen.getByText('Watch')).toHaveAttribute('data-level', 'watch');
    rerender(
      <ExecCard
        spec={runway}
        data={data({ cash: 4_000_000 })}
        now={NOW}
        labels={{ attention: { watch: 'Look', act: 'Now' } }}
      />,
    );
    expect(frame()).toHaveAttribute('data-attention', 'act');
    expect(screen.getByText('Now')).toHaveAttribute('data-level', 'act');
  });

  it('loading: a placeholder shaped like the variant, no attention, busy', () => {
    render(<ExecCard spec={runway} data={data()} state="loading" take={1} display="b" />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(frame().querySelector('[data-jk="exec-skeleton"]')).toHaveAttribute('data-kind', 'stacked');
    expect(frame()).not.toHaveAttribute('data-attention');
    expect(frame().querySelector('[data-jk="exec-view"]')).toBeNull();
    expect(frame().querySelector('[data-jk-part="body"]')).toHaveAttribute('aria-busy', 'true');
  });

  it('empty: says what would appear and which source is missing, with or without the state', () => {
    const { rerender } = render(<ExecCard spec={runway} />);
    expect(frame()).toHaveTextContent(
      'Months of cash left at the current burn will show here. Connect a bank account and a spend source.',
    );
    expect(frame().querySelector('[data-jk-part="body"]')).toHaveAttribute('data-state', 'empty');
    rerender(<ExecCard spec={runway} data={data()} state="empty" />);
    expect(frame().querySelector('[data-jk-part="body"]')).toHaveAttribute('data-state', 'empty');
    expect(frame()).not.toHaveAttribute('data-attention');
  });

  it('a ready card whose view has nothing to draw is empty too', () => {
    render(<ExecCard spec={runway} data={data({ burn: 0, changes: [] })} take={0} display="b" now={NOW} />);
    expect(frame().querySelector('[data-jk-part="body"]')).toHaveAttribute('data-state', 'empty');
  });

  it('error: says what failed and retries through the callback; no button without one', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(<ExecCard spec={runway} data={data()} state="error" onRetry={onRetry} />);
    expect(frame()).toHaveTextContent('Couldn’t refresh runway.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
    rerender(<ExecCard spec={{ ...runway, errorText: 'The bank did not answer.' }} data={data()} state="error" />);
    expect(frame()).toHaveTextContent('The bank did not answer.');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('a treatment or an attention rule that throws shows the error state, not a crash', () => {
    const view = (): ExecView => ({ kind: 'stat', value: count(1), label: 'A' });
    const take = (id: string, a: () => ExecView) => ({
      id,
      label: 'Take',
      kinds: { a: 'stat' as const, b: 'ranked' as const },
      a,
      b: (): ExecView => ({ kind: 'ranked', rows: [] }),
    });
    const broken = defineExecCard<object>({
      id: 'cfo.broken',
      persona: 'cfo',
      title: 'Broken',
      question: 'Does it hold?',
      sources: ['bank'],
      emptyText: 'Nothing yet. Connect a bank account.',
      attention: () => 'calm',
      takes: [
        take('one', () => {
          throw new Error('boom');
        }),
        take('two', view),
        take('three', view),
        take('four', view),
      ],
    });
    const { rerender } = render(<ExecCard spec={broken} data={{}} />);
    expect(screen.getByRole('region', { name: /^Broken: / }).querySelector('[data-jk-part="body"]')).toHaveAttribute(
      'data-state',
      'error',
    );
    rerender(
      <ExecCard
        spec={{
          ...broken,
          attention: () => {
            throw new Error('boom');
          },
        }}
        data={{}}
        take={1}
      />,
    );
    expect(screen.getByRole('region', { name: /^Broken: / }).querySelector('[data-jk-part="body"]')).toHaveAttribute(
      'data-state',
      'error',
    );
  });

  it('shows the take and treatment switch only with onVariantChange, and reports the choice', async () => {
    const user = userEvent.setup();
    const onVariantChange = vi.fn();
    const { rerender } = render(<ExecCard spec={runway} data={data()} now={NOW} />);
    expect(frame().querySelector('[data-jk-part="variant"]')).toBeNull();
    rerender(<ExecCard spec={runway} data={data()} now={NOW} take={1} onVariantChange={onVariantChange} />);
    expect(screen.getByRole('radiogroup', { name: 'What it shows' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'When the cash runs out' }));
    expect(onVariantChange).toHaveBeenLastCalledWith({ take: 3, display: 'a' });
    await user.click(screen.getByRole('radio', { name: 'B: stacked' }));
    expect(onVariantChange).toHaveBeenLastCalledWith({ take: 1, display: 'b' });
    expect(frame().querySelector('[data-jk-part="variant"]')).toHaveAttribute('data-jk-interactive');
  });

  it('folds to its header and keeps its attention', () => {
    render(<ExecCard spec={runway} data={data()} folded owner={owner} now={NOW} />);
    expect(frame()).toHaveAttribute('data-folded');
    expect(frame().querySelector('[data-jk-part="body"]')).toBeNull();
    expect(frame().querySelector('[data-jk="provenance-row"]')).toBeNull();
    expect(frame()).toHaveAttribute('data-attention', 'watch');
  });

  it('takes the clock from a provider, the locale from props, and an out-of-range take falls back to the first', () => {
    render(
      <ClockProvider now={() => NOW}>
        <ExecCard spec={runway} data={data()} take={9 as 0} asOf={NOW - 60_000} timeZone="UTC" locale="de-DE" />
      </ClockProvider>,
    );
    expect(frame()).toHaveAttribute('data-take', 'months-left');
    expect(frame()).toHaveTextContent('16,5 mo');
    expect(frame().querySelector('[data-jk-part="as-of"]')).toHaveTextContent('17:40');
    expect(money(1).unit).toBe('money');
  });
});
