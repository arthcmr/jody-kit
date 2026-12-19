// The chief revenue officer's four cards. One story per card shows its eight variants (four takes by two
// treatments) with captions, in light and in dark. See docs/exec-cards.md.
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { EXEC_DAYS, EXEC_DAY_LABELS, EXEC_SCENARIOS, attentionArc } from 'jody-kit/fixtures/exec';
import { execCardsOf, type ExecVariant } from 'jody-kit/exec';
import { Canvas, Caption, FixtureCard, VariantGrid, overflowOffenders } from '../_shared';

const PERSONA = 'cro' as const;

const meta = {
  title: 'Widgets/Exec/Cards/CRO',
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Quarter target, Deals that decide, Stalled deals and At-risk customers. Columns are takes 1 to 4; the top row is treatment A, the bottom row treatment B. Data: the fixture company, on the day each story names.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const dark = { globals: { theme: 'dark' } } as const;

/** All eight variants render, each in its own card, with its caption. */
const eight: Story['play'] = async ({ canvasElement }) => {
  const grid = within(canvasElement).getByTestId('variant-grid');
  await expect(grid.querySelectorAll('[data-jk="card-frame"]')).toHaveLength(8);
  await expect(grid.querySelectorAll('[data-jk-part="body"][data-state="ready"]')).toHaveLength(8);
  await expect(within(grid).getByText(/^Take 1 · A: /)).toBeInTheDocument();
  await expect(within(grid).getByText(/^Take 4 · B: /)).toBeInTheDocument();
  // nothing is cut off: no body has more content than room, and no element leaves its card
  await document.fonts.ready;
  await expect(overflowOffenders(grid)).toEqual([]);
};

export const Target: Story = { render: () => <VariantGrid cardId="cro.target" day="tue" />, play: eight };
export const TargetDark: Story = { ...Target, ...dark };
export const Deals: Story = { render: () => <VariantGrid cardId="cro.deals" day="wed" />, play: eight };
export const DealsDark: Story = { ...Deals, ...dark };
export const Stalled: Story = { render: () => <VariantGrid cardId="cro.stalled" day="tue" />, play: eight };
export const StalledDark: Story = { ...Stalled, ...dark };
export const Risk: Story = { render: () => <VariantGrid cardId="cro.risk" day="wed" />, play: eight };
export const RiskDark: Story = { ...Risk, ...dark };

/** Every card in every body state: normal, empty, loading, error and edge data (long names, zeros, fifty rows). */
export const States: Story = {
  render: () => (
    <Canvas>
      <div className="grid gap-6" style={{ gridTemplateColumns: 'repeat(5, 360px)', width: 'max-content' }}>
        {execCardsOf(PERSONA).flatMap((spec) =>
          EXEC_SCENARIOS.map((scenario) => (
            <div key={`${spec.id}-${scenario}`} data-testid={`${spec.id}-${scenario}`}>
              <Caption>
                {spec.title} · {scenario}
              </Caption>
              <FixtureCard
                cardId={spec.id}
                scenario={scenario}
                width={360}
                height={300}
                label={`${spec.title}, ${scenario}`}
              />
            </div>
          )),
        )}
      </div>
    </Canvas>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('status', { name: 'Loading' })).toHaveLength(4);
    await expect(c.getAllByRole('button', { name: 'Try again' })).toHaveLength(4);
    await expect(c.getAllByText(/Connect (a sales source|product usage)/)).toHaveLength(4);
  },
};
export const StatesDark: Story = { ...States, ...dark };

/** The week, Monday to Friday: each card asks for attention only on the days something is off. */
export const Week: Story = {
  render: () => (
    <Canvas>
      <div className="grid gap-x-5 gap-y-6" style={{ gridTemplateColumns: 'repeat(5, 320px)', width: 'max-content' }}>
        {execCardsOf(PERSONA).flatMap((spec) =>
          EXEC_DAYS.map((day) => (
            <div key={`${spec.id}-${day}`} data-testid={`${spec.id}-${day}`}>
              <Caption>
                {EXEC_DAY_LABELS[day]} · {attentionArc(spec.id)[day]}
              </Caption>
              <FixtureCard
                cardId={spec.id}
                day={day}
                width={320}
                height={300}
                label={`${spec.title}, ${EXEC_DAY_LABELS[day]}`}
              />
            </div>
          )),
        )}
      </div>
    </Canvas>
  ),
  play: async ({ canvasElement }) => {
    const cell = (id: string) => within(canvasElement).getByTestId(id).querySelector('[data-jk="card-frame"]')!;
    await expect(cell('cro.target-mon')).not.toHaveAttribute('data-attention');
    await expect(cell('cro.target-tue')).toHaveAttribute('data-attention', 'watch');
    await expect(cell('cro.stalled-tue')).toHaveAttribute('data-attention', 'act');
    await expect(cell('cro.stalled-thu')).toHaveAttribute('data-attention', 'watch');
    await expect(cell('cro.risk-mon')).not.toHaveAttribute('data-attention');
    await expect(cell('cro.risk-wed')).toHaveAttribute('data-attention', 'act');
  },
};

function Switchable() {
  const [v, setV] = useState<ExecVariant>({ take: 0, display: 'a' });
  return (
    <Canvas>
      <FixtureCard
        cardId="cro.target"
        day="tue"
        take={v.take}
        display={v.display}
        width={400}
        height={400}
        onVariantChange={setV}
      />
    </Canvas>
  );
}

/** With `onVariantChange` the header shows the take and treatment switch. On comparison boards it is hidden. */
export const Switch: Story = {
  render: () => <Switchable />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('radio', { name: 'B: stat' }));
    await expect(canvasElement.querySelector('[data-jk="exec-view"]')).toHaveAttribute('data-kind', 'stat');
    await userEvent.click(c.getByRole('radio', { name: 'The quarter so far' }));
    await expect(canvasElement.querySelector('[data-jk="exec-view"]')).toHaveAttribute('data-kind', 'split');
  },
};
