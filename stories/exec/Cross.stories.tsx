// The cross-area card "Promise with impact" (JK-73): built once, one take, no comparison grid. Shown on the chief
// executive's board and in the morning briefing. Data: the fixture company's week; the card reads the same deal value,
// burn and delivery date as every persona's cards.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { EXEC_DAYS, EXEC_DAY_LABELS } from 'jody-kit/fixtures/exec';
import { Canvas, Caption, FixtureCard, overflowOffenders } from './_shared';

const ID = 'cross.promise-impact';

const meta = {
  title: 'Widgets/Exec/Cards/Cross-area',
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Promise with impact: each open promise next to what it moves for the company (a deal as a share of the month target, cash as months of runway, a delivery as its date and the customers waiting on it). One take, built once.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** The card on Wednesday (the deal at risk, the delivery slipped), and every body state beside it. */
export const PromiseWithImpact: Story = {
  render: () => (
    <Canvas>
      <div className="flex flex-wrap items-start gap-6" data-testid="cross">
        <div>
          <Caption>Wednesday</Caption>
          <FixtureCard cardId={ID} day="wed" label="Promise with impact, Wednesday" />
        </div>
        {(['edge', 'empty', 'loading', 'error'] as const).map((scenario) => (
          <div key={scenario} data-testid={scenario === 'edge' ? 'cross-edge' : undefined}>
            <Caption>{scenario}</Caption>
            <FixtureCard cardId={ID} scenario={scenario} label={`Promise with impact, ${scenario}`} />
          </div>
        ))}
      </div>
    </Canvas>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const card = c.getByRole('region', { name: 'Promise with impact, Wednesday' });
    await expect(card.querySelector('[data-jk-part="body"]')).toHaveAttribute('data-state', 'ready');
    await expect(card).toHaveTextContent('15%');
    await document.fonts.ready;
    // the edge case (fifty rows) is taller than any card: its body scrolls by design, so only the others are held to it
    const edge = c.getByTestId('cross-edge');
    const offenders = overflowOffenders(c.getByTestId('cross')).filter(
      (o) => !o.startsWith('Promise with impact, edge'),
    );
    await expect(offenders).toEqual([]);
    await expect(edge.querySelector('[data-jk-part="body"]')).toHaveAttribute('data-state', 'ready');
  },
};
export const PromiseWithImpactDark: Story = { ...PromiseWithImpact, globals: { theme: 'dark' } };

/** The same card each morning of the week: the deal goes at risk, then closes; the delivery slips on Wednesday. */
export const Week: Story = {
  render: () => (
    <Canvas>
      <div className="flex flex-wrap items-start gap-6">
        {EXEC_DAYS.map((day) => (
          <div key={day}>
            <Caption>{EXEC_DAY_LABELS[day]}</Caption>
            <FixtureCard cardId={ID} day={day} label={`Promise with impact, ${EXEC_DAY_LABELS[day]}`} />
          </div>
        ))}
      </div>
    </Canvas>
  ),
};
