// Dashboard: FilterBar, KPI tiles, three charts and a table, all driven by one seeded dataset and one filter state.
// Responsive: one column on a phone (the filters fold into a sheet), two on a tablet, three on desktop.
import { useMemo } from 'react';
import { BarChart, Donut, KpiTile, LineChart } from 'jody-kit/charts';
import { FilterBar, useFilters } from 'jody-kit/filters';
import { SimpleTable } from 'jody-kit/table';
import { DAY, FIXED_NOW } from 'jody-kit/fixtures';
import { ORDERS, ORDER_SCHEMA, REGIONS, STATUSES, TODAY, usd, WINDOW_DAYS, type Order } from './orders';

const DAYS = Array.from({ length: WINDOW_DAYS }, (_, i) => FIXED_NOW - (WINDOW_DAYS - 1 - i) * DAY);
const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);

export function DashboardPage() {
  const f = useFilters<Order>({ schema: ORDER_SCHEMA, defaultValue: { sort: { key: 'date', dir: 'desc' } } });
  const rows = useMemo(() => f.apply(ORDERS), [f]);
  const counts = useMemo(
    () => Object.fromEntries((ORDER_SCHEMA.facets ?? []).map((d) => [d.id, f.counts(ORDERS, d.id)])),
    [f],
  );
  const paid = rows.filter((r) => r.status === 'paid');
  const revenue = paid.reduce((s, r) => s + r.amount, 0);
  const avg = paid.length ? Math.round(revenue / paid.length) : 0;
  const refundRate = rows.length
    ? Math.round((rows.filter((r) => r.status === 'refunded').length / rows.length) * 100)
    : 0;

  // the same filtered rows feed every chart; the date key uses the order's own ISO day
  const perDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of paid) m.set(r.date, (m.get(r.date) ?? 0) + r.amount);
    return DAYS.map((t) => m.get(dayKey(t)) ?? 0);
  }, [paid]);
  const perRegion = REGIONS.map((g) => paid.filter((r) => r.region === g).reduce((s, r) => s + r.amount, 0));
  const perStatus = STATUSES.map((s) => ({
    id: s,
    label: s[0]!.toUpperCase() + s.slice(1),
    value: rows.filter((r) => r.status === s).length,
  }));

  return (
    <main data-pg="dashboard" className="min-h-full bg-paper-2 px-3 py-4 sm:px-6">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
        <header className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[22px] font-semibold text-ink">Orders</h1>
          <p className="text-[13px] text-ink-3">
            Last {WINDOW_DAYS} days, up to {TODAY}
          </p>
        </header>
        <section aria-label="Filters" className="rounded-2xl bg-paper p-3 shadow-card">
          <FilterBar
            schema={ORDER_SCHEMA}
            state={f.state}
            onChange={f.set}
            counts={counts}
            resultCount={rows.length}
            today={TODAY}
            searchDelay={0}
          />
        </section>
        <section aria-label="Key numbers" data-pg="kpis" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiTile label="Revenue (paid)" value={revenue} unit="money" spark={perDay} />
          <KpiTile label="Average paid order" value={avg} unit="money" />
          <KpiTile label="Refund rate" value={refundRate} unit="percent" note={`${rows.length} orders`} />
        </section>
        <section aria-label="Charts" className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div className="min-w-0 rounded-2xl bg-paper p-3 shadow-card lg:col-span-2">
            <LineChart
              label="Revenue by day"
              title="Revenue by day"
              x={DAYS}
              series={[{ id: 'revenue', label: 'Revenue', values: perDay }]}
              unit="money"
            />
          </div>
          <div className="min-w-0 rounded-2xl bg-paper p-3 shadow-card">
            <Donut label="Orders by status" title="Orders by status" data={perStatus} />
          </div>
          <div className="min-w-0 rounded-2xl bg-paper p-3 shadow-card lg:col-span-3">
            <BarChart
              label="Revenue by region"
              title="Revenue by region"
              categories={REGIONS}
              series={[{ id: 'revenue', label: 'Revenue', values: perRegion }]}
              unit="money"
            />
          </div>
        </section>
        <section aria-label="Orders table" className="min-w-0 rounded-2xl bg-paper p-3 shadow-card">
          <h2 className="mb-2 text-[14px] font-semibold text-ink" data-pg="table-title">
            {rows.length} orders
          </h2>
          <div className="overflow-x-auto" data-pg="orders-table">
            <SimpleTable
              label="Orders"
              columns={['Order', 'Customer', 'Region', 'Status', 'Amount', 'Date']}
              rows={rows.map((r) => [r.id, r.customer, r.region, r.status, usd(r.amount), r.date])}
              maxRows={10}
            />
          </div>
        </section>
      </div>
    </main>
  );
}
