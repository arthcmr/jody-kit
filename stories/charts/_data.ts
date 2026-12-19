// Synthetic chart data for the stories, from the seeded fixtures.
import { donutSlices, kpis, series as fxSeries } from 'jody-kit/fixtures';
import type { ChartSeries } from 'jody-kit/charts';

const DAY = 86400000;
const START = Date.UTC(2026, 0, 5);

/** `n` series of `points` daily values with epoch-ms x values. */
export function lineData(n = 1, points = 14): { x: number[]; series: ChartSeries[] } {
  const raw = fxSeries(n, points);
  return {
    x: Array.from({ length: points }, (_, i) => START + i * DAY),
    series: raw.map((s) => ({ id: s.id, label: s.label, values: s.values })),
  };
}

/** Category data for bar charts. */
export function barData(n = 1, cats = 6): { categories: string[]; series: ChartSeries[] } {
  const names = ['North', 'South', 'East', 'West', 'Central', 'Online', 'Partners', 'Retail'];
  const raw = fxSeries(n, cats);
  return { categories: names.slice(0, cats), series: raw.map((s) => ({ id: s.id, label: s.label, values: s.values })) };
}

export const slices = (n = 5) => donutSlices(n).map((s) => ({ id: s.id, label: s.label, value: s.value }));
export const kpiRow = (n = 3) => kpis(n);

export const SALES_TABLE = {
  title: 'Sales',
  columns: [
    { id: 'month', name: 'Month' },
    { id: 'region', name: 'Region' },
    { id: 'revenue', name: 'Revenue' },
    { id: 'deals', name: 'Deals' },
    { id: 'win', name: 'Win rate' },
  ],
  rows: [
    ['2026-01', 'North', '$12,000', '8', '30%'],
    ['2026-01', 'South', '$8,000', '5', '25%'],
    ['2026-02', 'North', '$15,500', '9', '35%'],
    ['2026-02', 'South', '$7,200', '4', '20%'],
    ['2026-03', 'North', '$18,000', '11', '40%'],
    ['2026-03', 'South', '$9,900', '6', '28%'],
    ['2026-04', 'West', '$4,000', '2', '50%'],
  ].map(([month, region, revenue, deals, win], i) => ({ id: `r${i}`, cells: { month, region, revenue, deals, win } })),
};

export const TRACKER_TABLE = {
  title: 'Launch tracker',
  columns: [
    { id: 'id', name: 'ID' },
    { id: 'task', name: 'Task' },
    { id: 'owner', name: 'Owner' },
    { id: 'status', name: 'Status' },
    { id: 'due', name: 'Due' },
  ],
  rows: [
    ['1', 'Landing page', 'Mara', 'Done', '2026-12-01'],
    ['2', 'Pricing', 'Idris', 'In progress', '2026-12-05'],
    ['3', 'Deck', 'Mara', 'Done', '2026-12-08'],
    ['4', 'Help center', 'Idris', 'Blocked', '2026-12-10'],
    ['5', 'Onboarding', 'Mara', 'In progress', '2026-12-12'],
  ].map(([id, task, owner, status, due], i) => ({ id: `r${i}`, cells: { id, task, owner, status, due } })),
};
