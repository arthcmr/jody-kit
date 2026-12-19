import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { StatusTimeline } from 'jody-kit/widgets';
import { DAY, FIXED_NOW, FIXED_TIME_ZONE } from 'jody-kit/fixtures';
import { EXEC_WORLD } from 'jody-kit/fixtures/exec';

const TONES = ['crit', 'good', 'warn', 'good', 'neutral'] as const;
const WORDS = ['late', 'on track', 'at risk', 'on track', 'not started'];
const start = FIXED_NOW - 24 * DAY;
const lanes = EXEC_WORLD.projects.slice(0, 5).map((p, i) => ({
  id: p.id,
  label: p.name,
  sub: `${Math.round(p.progress * 100)}% done`,
  bars: [
    { start: Math.max(p.start, start), end: p.end, tone: TONES[i], progress: p.progress, label: WORDS[i] },
    ...(i === 0 ? [{ start: p.end + 14 * DAY, end: p.end + 14 * DAY, tone: 'crit' as const, label: 'new date' }] : []),
  ],
}));

const meta = {
  title: 'Widgets/Exec/Parts/StatusTimeline',
  component: StatusTimeline,
  args: {
    label: 'Quarter deliveries',
    lanes,
    start,
    end: FIXED_NOW + 60 * DAY,
    today: FIXED_NOW,
    timeZone: FIXED_TIME_ZONE,
  },
  decorators: [
    (S) => (
      <div className="w-[420px]">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Bars and points on a date axis, one row per thing, coloured by status, with a today line. Each bar is read out with its dates and status.',
      },
    },
  },
} satisfies Meta<typeof StatusTimeline>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(within(c.getByRole('list', { name: 'Quarter deliveries' })).getAllByRole('listitem')).toHaveLength(5);
    await expect(c.getByText('Today')).toBeInTheDocument();
  },
};
export const Dark: Story = { globals: { theme: 'dark' } };
export const Narrow: Story = {
  decorators: [
    (S) => (
      <div className="w-60">
        <S />
      </div>
    ),
  ],
};
/** Long names, bars that start before and end after the axis, a lane with nothing on it, and no lanes. */
export const Edge: Story = {
  render: (args) => (
    <div className="flex flex-col gap-6">
      <StatusTimeline
        {...args}
        label="Edge timeline"
        end={FIXED_NOW + 500 * DAY}
        lanes={[
          {
            id: 'a',
            label: 'A lane name that goes on well past the label column it sits in, twice over',
            sub: 'And a second line just as long as the first one',
            bars: [{ start: start - 400 * DAY, end: FIXED_NOW + 900 * DAY, tone: 'warn', progress: 3 }],
          },
          { id: 'b', label: 'Nothing on it', bars: [] },
          {
            id: 'c',
            label: 'A point at the very end',
            bars: [{ start: FIXED_NOW + 500 * DAY, end: FIXED_NOW + 500 * DAY, tone: 'crit' }],
          },
        ]}
      />
      <StatusTimeline {...args} label="Empty timeline" lanes={[]} />
    </div>
  ),
};
