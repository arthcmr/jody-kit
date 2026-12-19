// One seeded dataset behind the dashboard scenario: 64 invented orders over the 28 days before the fixed clock.
import { company, createRng, DAY, FIXED_NOW, isoDate, people } from 'jody-kit/fixtures';
import type { FilterSchema } from 'jody-kit/filters';

export type OrderStatus = 'paid' | 'pending' | 'refunded';
export interface Order {
  id: string;
  customer: string;
  owner: string;
  region: 'North' | 'South' | 'East' | 'West';
  status: OrderStatus;
  amount: number;
  date: string;
}

export const REGIONS: Order['region'][] = ['North', 'South', 'East', 'West'];
export const STATUSES: OrderStatus[] = ['paid', 'pending', 'refunded'];
export const TODAY = isoDate(FIXED_NOW);
/** Start of the window the data covers (28 days ending today). */
export const WINDOW_DAYS = 28;

function build(): Order[] {
  const rng = createRng(2026);
  const owners = people(rng, 5).map((p) => p.firstName);
  return Array.from({ length: 64 }, (_, i) => {
    const c = company(rng);
    const r = rng.next();
    return {
      id: `ORD-${String(1001 + i)}`,
      customer: c.name,
      owner: rng.pick(owners),
      region: rng.pick(REGIONS),
      status: r < 0.62 ? 'paid' : r < 0.88 ? 'pending' : 'refunded',
      amount: rng.int(4, 90) * 25,
      date: isoDate(FIXED_NOW - rng.int(0, WINDOW_DAYS - 1) * DAY),
    };
  });
}

export const ORDERS: readonly Order[] = build();

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export const ORDER_SCHEMA: FilterSchema<Order> = {
  search: ['customer', 'id', 'owner'],
  facets: [
    { id: 'status', label: 'Status', options: STATUSES.map((s) => ({ value: s, label: cap(s) })) },
    { id: 'region', label: 'Region', options: REGIONS.map((s) => ({ value: s, label: s })) },
  ],
  ranges: [
    { id: 'amount', label: 'Amount', min: 0, max: 2250, step: 25, format: (n) => `$${n.toLocaleString('en-US')}` },
  ],
  dates: [{ id: 'date', label: 'Date' }],
  sorts: [
    { id: 'date', label: 'Date', defaultDir: 'desc' },
    { id: 'amount', label: 'Amount', defaultDir: 'desc' },
    { id: 'customer', label: 'Customer' },
  ],
};

export const usd = (n: number) => `$${n.toLocaleString('en-US')}`;
