import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ProvenanceRow } from 'jody-kit/exec';
import { FIXED_NOW, FIXED_TIME_ZONE } from 'jody-kit/fixtures';
import { EXEC_CONNECTORS, asSource, execOf } from 'jody-kit/fixtures/exec';

const cfo = execOf('cfo');
const sources = EXEC_CONNECTORS.filter((c) => ['mercury', 'ramp'].includes(c.id)).map(asSource);

const meta = {
  title: 'Widgets/Exec/Parts/ProvenanceRow',
  component: ProvenanceRow,
  args: { owner: cfo, sources, asOf: FIXED_NOW - 13 * 60_000, now: FIXED_NOW, timeZone: FIXED_TIME_ZONE },
  decorators: [
    (S) => (
      <div className="flex w-[340px] rounded-[12px] border border-pline bg-panel px-4 py-2">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Who owns the number, where it came from and when. Each source is a neutral monogram tile with an empty logo slot (`logo`): the kit draws no third-party logos.',
      },
    },
  },
} satisfies Meta<typeof ProvenanceRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('img', { name: 'Mercury' })).toHaveTextContent('Mc');
    await expect(c.getByText('As of 9:28 AM')).toBeInTheDocument();
    // the logo slot is empty: no image is drawn
    await expect(canvasElement.querySelector('img')).toBeNull();
  },
};
export const Dark: Story = { globals: { theme: 'dark' } };
/** A source that is not connected is dashed and dimmed, and named as such. */
export const NotConnected: Story = {
  args: { sources: [sources[0]!, { ...sources[1]!, connected: false }] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: 'Ramp, not connected' })).toBeInTheDocument();
  },
};
/** A long name, many sources, older data and a narrow card. */
export const Edge: Story = {
  render: (args) => (
    <div className="flex w-full flex-col gap-3">
      <ProvenanceRow
        {...args}
        owner={{
          name: 'A name that goes on well past the width of the row it sits in',
          role: 'Chief of an extraordinarily long title',
        }}
        sources={EXEC_CONNECTORS.slice(0, 9).map(asSource)}
        asOf={FIXED_NOW - 4 * 86_400_000}
      />
      <div className="w-[180px]">
        <ProvenanceRow {...args} />
      </div>
      <ProvenanceRow now={FIXED_NOW} sources={sources} />
      <ProvenanceRow now={FIXED_NOW} owner={cfo} />
    </div>
  ),
};
