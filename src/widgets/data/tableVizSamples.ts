// Seeded sample data for the table and viz cards. Self-contained (src/ may not import fixtures/): invented names,
// same seed gives the same output.
import { pickChart, profileColumns, candidates, vizHeight } from '../../charts';
import { tableSize, type TableData } from '../../table';
import { chartTableOf } from './VizCard';
import { rngFor } from './samples';

const PRODUCTS = [
  'Starter kit',
  'Team license',
  'Design audit',
  'Brand sprint',
  'Workshop seat',
  'Data export',
  'Support pack',
];
const REGIONS = ['North', 'South', 'East', 'West'];

/** A small orders table: item, region, date, a Total column of formulas, units and unit price (currency). */
export function sampleTable(seed: number | string = 'jody-kit', rows = 8): TableData {
  const r = rngFor(`table:${seed}`);
  const col = (id: string, name: string, kind: TableData['cols'][number]['kind'], w: number) => ({ id, name, kind, w });
  return {
    title: 'Orders',
    cols: [
      col('item', 'Item', 'text', 180),
      col('region', 'Region', 'text', 110),
      col('date', 'Date', 'date', 120),
      col('total', 'Total', 'currency', 120),
      col('units', 'Units', 'number', 90),
      col('price', 'Unit price', 'currency', 120),
    ],
    rows: Array.from({ length: rows }, (_, i) => ({
      id: `r${i + 1}`,
      cells: {
        item: r.pick(PRODUCTS),
        region: r.pick(REGIONS),
        date: `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`,
        units: String(r.int(1, 40)),
        price: String(r.int(20, 900)),
        total: `=E${i + 1}*F${i + 1}`,
      },
    })),
  };
}

/** Sample `item.data` and size of a table card. */
export function sampleTableCard(seed?: number | string) {
  const t = sampleTable(seed);
  const { w, h } = tableSize(t);
  return { w, h, data: { title: t.title!, cols: t.cols, rows: t.rows } };
}

/** Sample `item.data` and size of a visual card: the same orders table inline, charted by the rules. */
export function sampleVizCard(seed?: number | string) {
  const t = sampleTable(seed, 12);
  const profile = profileColumns(chartTableOf(t));
  const spec = pickChart(profile, candidates(profile));
  return {
    w: 600,
    h: vizHeight({ kpis: spec.kpis, charts: spec.charts }),
    data: { title: 'Orders at a glance', table: t, chart: 'auto' as const },
  };
}
