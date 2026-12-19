import type { Meta, StoryObj } from '@storybook/react-vite';
import { FONT_FAMILIES, TYPE_SCALE } from 'jody-kit/tokens';
import { Page, Section } from './_shared';

function Typography() {
  return (
    <Page>
      <Section title="Families" note="Libre Franklin is the interface. Caveat is Jody's handwriting, Nothing You Could Do the logotype. Serif is new in the kit; mono falls back to the system mono (JetBrains Mono is not loaded).">
        <div className="grid gap-4">
          <div className="font-sans text-[22px]" data-family="sans">
            font-sans: Libre Franklin. Quiet tools for a loud week.
          </div>
          <div className="font-hand text-[26px]" data-family="hand">
            font-hand: Caveat. Ask me again tomorrow.
          </div>
          <div className="font-logo text-[26px]" data-family="logo">
            font-logo: Nothing You Could Do
          </div>
          <div className="font-serif text-[22px]" data-family="serif">
            font-serif: Georgia. The quick brown fox jumps over the lazy dog.
          </div>
          <div className="font-mono text-[15px]" data-family="mono">
            font-mono: const board = new Board(&#123; zoom: 1 &#125;);
          </div>
        </div>
        <pre className="mt-4 overflow-auto rounded-[10px] bg-panel2 p-3 text-[12px] leading-relaxed text-ink-2">{JSON.stringify(FONT_FAMILIES, null, 2)}</pre>
      </Section>

      <Section title="Type scale" note="The sizes in use on the board, grouped by the Design area role that scales them (--ts-small, --ts-body, --ts-title, --ts-display).">
        <table className="w-full border-separate border-spacing-0 text-left text-[13px]">
          <thead>
            <tr className="text-[12px] text-mute">
              <th className="border-b border-pline py-2 pr-4 font-medium">Name</th>
              <th className="border-b border-pline py-2 pr-4 font-medium">Size</th>
              <th className="border-b border-pline py-2 pr-4 font-medium">Role</th>
              <th className="border-b border-pline py-2 font-medium">Sample</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(TYPE_SCALE).map(([name, s]) => (
              <tr key={name} data-style={name}>
                <td className="border-b border-pline py-1.5 pr-4 font-medium text-ink">{name}</td>
                <td className="border-b border-pline py-1.5 pr-4 tabular-nums text-ink-2">{s.size}px</td>
                <td className="border-b border-pline py-1.5 pr-4 text-ink-2">{s.role}</td>
                <td className="border-b border-pline py-1.5 text-ink" style={{ fontSize: s.size }}>
                  Plan the week, then let Jody handle the rest
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Weights and tracking" note="Body text runs at -0.005em letter spacing. Weights 400, 500 and 600 are loaded.">
        <div className="grid gap-1 text-[17px]">
          <span className="font-normal">Regular 400, the card body</span>
          <span className="font-medium">Medium 500, buttons and chips</span>
          <span className="font-semibold">Semibold 600, titles and tags</span>
          <span className="text-2xs text-mute">text-2xs: 11px on 16px, the kit's small label size</span>
        </div>
      </Section>
    </Page>
  );
}

const meta = { title: 'Foundations/Typography', component: Typography, parameters: { layout: 'fullscreen' } } satisfies Meta<typeof Typography>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Families, the type scale and weights. */
export const Default: Story = {};
