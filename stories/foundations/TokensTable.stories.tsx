import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useState } from 'react';
import tokensCss from '../../src/tokens/tokens.css?raw';
import { Page, useThemeTick } from './_shared';

interface Row {
  name: string;
  /** selector -> declared value */
  values: Record<string, string>;
}

/** Reads tokens.css into rows: one per custom property, with the value each selector declares (last wins). */
function parse(css: string): Row[] {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rows = new Map<string, Row>();
  for (const block of src.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = block[1]!.split(',').map((s) => s.replace(/\s+/g, ' ').trim());
    for (const m of block[2]!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      const row = rows.get(m[1]!) ?? { name: m[1]!, values: {} };
      for (const sel of selectors) row.values[sel] = m[2]!.replace(/\s+/g, ' ').trim();
      rows.set(m[1]!, row);
    }
  }
  return [...rows.values()];
}

const COLS = [
  [':root', 'Light'],
  [":root[data-theme='dark']", 'Dark'],
] as const;

function TokensTable() {
  const rows = useMemo(() => parse(tokensCss), []);
  const [q, setQ] = useState('');
  const tick = useThemeTick();
  const shown = rows.filter((r) => r.name.includes(q.trim()));
  return (
    <Page>
      <label className="mb-3 flex items-center gap-2 text-[13px] text-ink">
        <span className="font-medium">Filter</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="--panel" className="h-8 w-[240px] rounded-md border border-pline bg-panel px-2 text-[13px] text-ink" />
        <span className="text-mute">
          {shown.length} of {rows.length} tokens
        </span>
      </label>
      <table className="w-full border-separate border-spacing-0 text-left text-[12px]" data-ticks={tick}>
        <thead>
          <tr className="text-mute">
            <th className="border-b border-pline py-2 pr-4 font-medium">Token</th>
            {COLS.map(([, label]) => (
              <th key={label} className="border-b border-pline py-2 pr-4 font-medium">
                {label}
              </th>
            ))}
            <th className="border-b border-pline py-2 pr-4 font-medium">Variants</th>
            <th className="border-b border-pline py-2 font-medium">Live</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const variants = Object.keys(r.values).filter((s) => !COLS.some(([c]) => c === s));
            return (
              <tr key={r.name} data-token={r.name}>
                <td className="border-b border-pline py-1.5 pr-4 font-mono font-semibold text-ink">{r.name}</td>
                {COLS.map(([sel]) => (
                  <td key={sel} className="max-w-[260px] truncate border-b border-pline py-1.5 pr-4 font-mono text-ink-2" title={r.values[sel]}>
                    {r.values[sel] ?? ''}
                  </td>
                ))}
                <td className="border-b border-pline py-1.5 pr-4 text-mute">{variants.map((s) => s.replace(':root', '').replace(/^\[|\]$/g, '')).join(' · ')}</td>
                <td className="border-b border-pline py-1.5 font-mono text-ink-2">{typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(r.name).trim()}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Page>
  );
}

const meta = { title: 'Foundations/Tokens table', component: TokensTable, parameters: { layout: 'fullscreen' } } satisfies Meta<typeof TokensTable>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every custom property in tokens.css with its light and dark values and the value live on this page. */
export const Default: Story = {};
