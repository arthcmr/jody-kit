import { describe, expect, it } from 'vitest';
import { checkSpec, checkView } from '../check';
import { EXEC_CARDS, EXEC_CROSS_CARDS, execCardsOf, execCrossCards } from './index';
import {
  CROSS_CARDS,
  impactRows,
  promiseImpact,
  promiseWithImpact,
  revenueAtRiskShare,
  type PromiseWithImpactData,
} from './cross';
import type { ExecView, Fmt } from '../types';

const DAY = 86_400_000;
const TODAY = Date.UTC(2026, 0, 15, 17);
const who = { id: 'w1', name: 'Wren Okafor', role: 'CRO' };
const base: PromiseWithImpactData = {
  currency: '$',
  today: TODAY,
  monthTarget: 1_000_000,
  burn: 500_000,
  promises: [
    {
      id: 'deal',
      text: 'Close the deal by Friday',
      owner: who,
      due: TODAY + DAY,
      status: 'open',
      revenue: 150_000,
      cash: 150_000,
    },
    { id: 'collect', text: 'Collect the invoice', owner: who, due: TODAY, status: 'open', cash: 100_000 },
    {
      id: 'sso',
      text: 'Deliver single sign-on',
      owner: who,
      due: TODAY + 15 * DAY,
      status: 'at-risk',
      cash: 58_000,
      delivery: { date: TODAY + 29 * DAY, waiting: ['First customer', 'Second customer'] },
    },
    { id: 'memo', text: 'Write the memo', owner: who, due: TODAY, status: 'open' },
  ],
};
const with_ = (over: Partial<PromiseWithImpactData>) => ({ ...base, ...over });
const value = (f: Fmt) => f.value;

describe('cross.promise-impact', () => {
  it('is a valid single-take cross-area card, registered once, shown to the chief executive', () => {
    expect(checkSpec(promiseWithImpact, base)).toEqual([]);
    expect(promiseWithImpact.takes).toHaveLength(1);
    expect(promiseWithImpact.scope).toBe('cross');
    expect(CROSS_CARDS).toEqual([promiseWithImpact]);
    expect(EXEC_CROSS_CARDS).toEqual([promiseWithImpact]);
    expect(EXEC_CARDS.filter((s) => s.id === 'cross.promise-impact')).toHaveLength(1);
    expect(execCrossCards('ceo')).toEqual([promiseWithImpact]);
    expect(execCrossCards('cfo')).toEqual([]);
    // a persona's own list leaves it out, so a persona's counts do not change
    expect(execCardsOf('ceo')).not.toContain(promiseWithImpact);
  });

  it('checkSpec holds a cross-area card to one take and a cross id, and a persona card to four', () => {
    const two = { ...promiseWithImpact, takes: [promiseWithImpact.takes[0], promiseWithImpact.takes[0]] };
    expect(checkSpec(two as unknown as typeof promiseWithImpact)).toEqual([
      'cross.promise-impact.takes: exactly one (a cross-area card is built once)',
    ]);
    expect(checkSpec({ ...promiseWithImpact, id: 'ceo.promise-impact' })).toEqual([
      'ceo.promise-impact.id: must be "cross.<card>" in kebab case',
    ]);
    const persona = { ...promiseWithImpact, scope: undefined, id: 'ceo.impact' };
    expect(checkSpec(persona)).toEqual(['ceo.impact.takes: exactly four']);
  });

  it('says what each promise moves: a deal as a share of the target, cash as runway, a delivery as its date and who waits', () => {
    const rows = impactRows(base);
    expect(rows.map((r) => r.id)).toEqual(['sso', 'collect', 'deal']); // at risk first, then by due date; the memo moves nothing
    const deal = promiseImpact(base.promises[0]!, base)!;
    expect(deal.kind).toBe('revenue');
    expect(deal.value).toEqual({ value: 15, unit: 'percent' });
    const cash = promiseImpact(base.promises[1]!, base)!;
    expect(cash.kind).toBe('runway');
    // 100K at 500K a month is 0.2 months: under half a month it reads in days
    expect(cash.value.unit).toBe('days');
    expect(value(cash.value)).toBeCloseTo(0.2 * 30.44);
    const big = promiseImpact({ ...base.promises[1]!, cash: 400_000 }, base)!;
    expect(big.value).toEqual({ value: 0.8, unit: 'months' });
    const sso = promiseImpact(base.promises[2]!, base)!;
    expect(sso.kind).toBe('delivery');
    expect(sso.value).toEqual({ value: TODAY + 29 * DAY, unit: 'date' });
    expect(JSON.stringify(sso.label)).toContain('customers');
    expect(promiseImpact(base.promises[3]!, base)).toBeUndefined();
  });

  it('falls back to amounts with no target and no burn', () => {
    const d = with_({ monthTarget: null, burn: 0 });
    expect(promiseImpact(d.promises[0]!, d)!.value).toEqual({ value: 150_000, unit: 'money', currency: '$' });
    expect(promiseImpact(d.promises[1]!, d)!.value).toEqual({ value: 100_000, unit: 'money', currency: '$' });
    expect(revenueAtRiskShare(d)).toBe(0);
  });

  it('asks for attention: act on a late promise or revenue at risk of 10% of target or more, watch on any at risk', () => {
    expect(promiseWithImpact.attention(base)).toBe('watch');
    expect(promiseWithImpact.attention(with_({ promises: base.promises.filter((p) => p.status !== 'at-risk') }))).toBe(
      'calm',
    );
    const late = base.promises.map((p) => (p.id === 'collect' ? { ...p, status: 'late' as const } : p));
    expect(promiseWithImpact.attention(with_({ promises: late }))).toBe('act');
    const dealRisk = base.promises.map((p) => (p.id === 'deal' ? { ...p, status: 'at-risk' as const } : p));
    expect(revenueAtRiskShare(with_({ promises: dealRisk }))).toBe(15);
    expect(promiseWithImpact.attention(with_({ promises: dealRisk }))).toBe('act');
  });

  it('returns valid views of the declared kinds for normal, empty and edge data', () => {
    const t = promiseWithImpact.takes[0];
    const cases: PromiseWithImpactData[] = [
      base,
      with_({ promises: [] }),
      with_({ promises: base.promises.map((p) => ({ ...p, status: 'kept' as const })) }),
      with_({
        monthTarget: 0,
        burn: -10,
        promises: Array.from({ length: 50 }, (_, i) => ({
          id: `p${i}`,
          text: `Promise ${i} with a name long enough to wrap twice inside the narrowest card on the board`,
          owner: who,
          due: i % 5 ? TODAY + i * DAY : null,
          status: (['late', 'at-risk', 'open', 'kept'] as const)[i % 4],
          revenue: i % 2 ? -i * 1000 : undefined,
          cash: i * 2000,
        })),
      }),
    ];
    for (const d of cases)
      for (const k of ['a', 'b'] as const) {
        const v = t[k](d) as ExecView;
        expect(v.kind).toBe(t.kinds[k]);
        expect(checkView(v)).toEqual([]);
      }
    const empty = t.a(with_({ promises: [] }));
    expect(empty.kind === 'promises' && empty.rows).toEqual([]);
    const kept = t.a(with_({ promises: base.promises.map((p) => ({ ...p, status: 'kept' as const })) }));
    expect(kept.kind === 'promises' && kept.summary).toBe('Every promise that moves something is kept.');
  });
});
