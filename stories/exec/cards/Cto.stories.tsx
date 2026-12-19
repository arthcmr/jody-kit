// The chief technology officer's four cards. One story per card shows its eight variants (four takes by two
// treatments) with captions, in light and in dark. This file is the pattern for every persona: copy it, change the
// ids. See docs/exec-cards.md.
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { EXEC_DAYS, EXEC_DAY_LABELS, EXEC_SCENARIOS, attentionArc } from 'jody-kit/fixtures/exec';
import { execCardsOf, type ExecVariant } from 'jody-kit/exec';
import { Canvas, Caption, FixtureCard, VariantGrid, overflowOffenders } from '../_shared';

const PERSONA = 'cto' as const;

const meta = {
  title: 'Widgets/Exec/Cards/CTO',
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Quarter deliveries, Incidents, Bottlenecks and Infra cost. Columns are takes 1 to 4; the top row is treatment A, the bottom row treatment B. Data: the fixture company on the day each story names (Wednesday for the slipped delivery and the outage, Thursday otherwise).',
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

export const Deliveries: Story = { render: () => <VariantGrid cardId="cto.deliveries" day="wed" />, play: eight };
export const DeliveriesDark: Story = { ...Deliveries, ...dark };
export const Incidents: Story = { render: () => <VariantGrid cardId="cto.incidents" day="wed" />, play: eight };
export const IncidentsDark: Story = { ...Incidents, ...dark };
export const Bottlenecks: Story = { render: () => <VariantGrid cardId="cto.bottlenecks" day="thu" />, play: eight };
export const BottlenecksDark: Story = { ...Bottlenecks, ...dark };
export const Infra: Story = { render: () => <VariantGrid cardId="cto.infra" day="thu" />, play: eight };
export const InfraDark: Story = { ...Infra, ...dark };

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
    await expect(c.getByText(/Connect a code host and a project tracker\./)).toBeInTheDocument();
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
    await expect(cell('cto.deliveries-tue')).not.toHaveAttribute('data-attention');
    await expect(cell('cto.deliveries-wed')).toHaveAttribute('data-attention', 'act');
    await expect(cell('cto.incidents-wed')).toHaveAttribute('data-attention', 'act');
    await expect(cell('cto.incidents-thu')).toHaveAttribute('data-attention', 'watch');
    await expect(cell('cto.bottlenecks-wed')).toHaveAttribute('data-attention', 'watch');
    await expect(cell('cto.bottlenecks-fri')).not.toHaveAttribute('data-attention');
    await expect(cell('cto.infra-mon')).not.toHaveAttribute('data-attention');
    await expect(cell('cto.infra-tue')).toHaveAttribute('data-attention', 'act');
    await expect(cell('cto.infra-fri')).toHaveAttribute('data-attention', 'watch');
  },
};

function Switchable() {
  const [v, setV] = useState<ExecVariant>({ take: 0, display: 'a' });
  return (
    <Canvas>
      <FixtureCard
        cardId="cto.infra"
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
    await userEvent.click(c.getByRole('radio', { name: 'B: target' }));
    await expect(canvasElement.querySelector('[data-jk="exec-view"]')).toHaveAttribute('data-kind', 'target');
    await userEvent.click(c.getByRole('radio', { name: 'Cloud against AI inference' }));
    await expect(canvasElement.querySelector('[data-jk="exec-view"]')).toHaveAttribute('data-kind', 'ranked');
  },
};
