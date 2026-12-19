import type { Meta, StoryObj } from '@storybook/react-vite';
import { palette } from 'jody-kit/tokens';
import { Page, Section, useCssVar } from './_shared';

/** How a token holds its color: rgb channels (`rgb(var(--x))`, alpha works) or a plain CSS color. */
type Kind = 'rgb' | 'css';
interface Token {
  name: string;
  kind: Kind;
}
const rgb = (...names: string[]): Token[] => names.map((name) => ({ name, kind: 'rgb' }));
const css = (...names: string[]): Token[] => names.map((name) => ({ name, kind: 'css' }));

const GROUPS: Array<{ title: string; note?: string; tokens: Token[] }> = [
  { title: 'Ink and paper', note: 'The alvo family: space-separated rgb channels, used as rgb(var(--ink) / alpha).', tokens: rgb('--ink', '--ink-2', '--ink-3', '--ink-4', '--paper', '--paper-2', '--paper-3', '--line', '--line-2') },
  { title: 'Board surfaces', note: 'The board family: plain colors. The canvas changes with data-canvas="warm".', tokens: css('--canvas', '--track', '--panel', '--panel2', '--pline', '--chip', '--mute', '--inkp', '--dot', '--dot-near') },
  { title: 'Accent', note: 'Jody blue by default; data-accent="orange" swaps these. --focus follows the accent.', tokens: [...rgb('--jody', '--jody-soft', '--jody-ink', '--focus'), ...css('--acc', '--acc-ink', '--acc-soft')] },
  { title: 'Status', tokens: [...rgb('--gain', '--gain-soft', '--gain-strong', '--gain-muted', '--loss', '--loss-soft', '--loss-strong', '--loss-2', '--loss-muted', '--warn-bg', '--warn-fg', '--warn-icon', '--danger'), ...css('--ok', '--ok-soft')] },
  { title: 'Trade and highlight', tokens: rgb('--buy', '--sell', '--trade', '--highlight') },
  { title: 'Charts', note: '--viz-* are the board charts (D-80); --chart-* are the alvo series.', tokens: [...css('--viz-1', '--viz-muted', '--viz-grid'), ...rgb('--chart-bar', '--chart-bar-2')] },
];

const colorOf = (t: Token) => (t.kind === 'rgb' ? `rgb(var(${t.name}))` : `var(${t.name})`);

function Swatch({ token }: { token: Token }) {
  const value = useCssVar(token.name);
  return (
    <div className="w-[132px]" data-token={token.name}>
      <div className="h-14 rounded-[10px] border border-pline" style={{ background: colorOf(token) }} />
      <div className="mt-1.5 text-[12px] font-semibold text-ink">{token.name}</div>
      <div className="truncate text-[11px] text-mute" title={value}>
        {value || ' '}
      </div>
    </div>
  );
}

function Group({ title, note, tokens }: { title: string; note?: string; tokens: Token[] }) {
  return (
    <Section title={title} note={note}>
      <div className="flex flex-wrap gap-x-4 gap-y-5">
        {tokens.map((t) => (
          <Swatch key={t.name} token={t} />
        ))}
      </div>
    </Section>
  );
}

function AllColors() {
  return (
    <Page>
      {GROUPS.map((g) => (
        <Group key={g.title} {...g} />
      ))}
    </Page>
  );
}

type Entry = [string, string | Record<string, unknown> | readonly unknown[]];
const flat = (prefix: string, v: unknown, out: Array<[string, string]>) => {
  if (typeof v === 'string') out.push([prefix, v]);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v as Record<string, unknown>)) flat(`${prefix}.${k}`, x, out);
};

function PaletteColors() {
  return (
    <Page>
      <Section title="Literal colors" note="src/tokens/palette.ts: every hard-coded color of jody-app that components need, by group. Hex and rgba only; theme colors are tokens.">
        {(Object.entries(palette) as Entry[]).map(([group, values]) => {
          const rows: Array<[string, string]> = [];
          flat(group, values, rows);
          const colors = rows.filter(([, v]) => /^#|^rgba?\(/.test(v));
          return (
            <div key={group} className="mb-6">
              <h3 className="m-0 mb-2 text-[13px] font-semibold text-ink">{group}</h3>
              <div className="flex flex-wrap gap-x-3 gap-y-4">
                {colors.map(([name, v]) => (
                  <div key={name} className="w-[112px]" data-token={name}>
                    <div className="h-10 rounded-[8px] border border-pline" style={{ background: v }} />
                    <div className="mt-1 truncate text-[11px] font-semibold text-ink" title={name}>
                      {name.slice(group.length + 1)}
                    </div>
                    <div className="truncate text-[11px] text-mute" title={v}>
                      {v}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </Section>
    </Page>
  );
}

const meta = {
  title: 'Foundations/Colors',
  component: AllColors,
  parameters: { layout: 'fullscreen', docs: { description: { component: 'Every color token, live from the current theme, accent and canvas (use the toolbar for dark, orange and warm).' } } },
} satisfies Meta<typeof AllColors>;
export default meta;
type Story = StoryObj<typeof meta>;

/** All token groups. Switch the theme in the toolbar to see the dark values. */
export const Tokens: Story = {};

/** The literal colors from palette.ts. */
export const Palette: Story = { render: () => <PaletteColors /> };
