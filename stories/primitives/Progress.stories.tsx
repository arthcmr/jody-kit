import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Progress, type ProgressSize, type ProgressTone } from 'jody-kit/primitives';

const SIZES: ProgressSize[] = ['xs', 'sm', 'md', 'lg'];
const TONES: ProgressTone[] = ['accent', 'ok', 'warn', 'loss', 'viz', 'neutral', 'muted'];

const meta = {
  title: 'Primitives/Progress',
  component: Progress,
  args: { value: 60, label: 'Progress' },
  argTypes: {
    size: { control: 'inline-radio', options: SIZES },
    tone: { control: 'select', options: TONES },
    value: { control: { type: 'range', min: 0, max: 100 } },
  },
  decorators: [
    (S) => (
      <div className="w-72">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: { component: 'Bar. Source: sub-note bar (items/Sticky.jsx), widget progress, passphrase strength.' },
    },
  },
} satisfies Meta<typeof Progress>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col gap-4">
      {SIZES.map((s) => (
        <Progress key={s} {...args} size={s} />
      ))}
    </div>
  ),
};

export const Tones: Story = {
  render: (args) => (
    <div className="flex flex-col gap-4">
      {TONES.map((t) => (
        <Progress key={t} {...args} tone={t} label={t} />
      ))}
    </div>
  ),
};

export const WithDoneLabel: Story = {
  args: { value: 1, max: 3, size: 'xs', showLabel: true, label: 'Sub-notes' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('1 of 3 done')).toBeInTheDocument();
    await expect(c.getByRole('progressbar', { name: 'Sub-notes' })).toHaveAttribute('aria-valuenow', '1');
  },
};

export const WidgetGoal: Story = {
  render: () => (
    <div className="text-[12.5px]">
      <div className="flex justify-between text-ink">
        <span>Ship the quarterly update</span>
        <span className="tabular-nums text-[color:var(--mute)]">72%</span>
      </div>
      <Progress value={72} className="mt-1" label="Ship the quarterly update" />
    </div>
  ),
};

export const PassphraseStrength: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <Progress value={50} tone="warn" label="Passphrase strength" trailing="Fair" />
      <Progress value={100} tone="ok" label="Passphrase strength" trailing="Strong" />
    </div>
  ),
};

export const Empty: Story = { args: { value: 0 } };
export const Complete: Story = { args: { value: 100, tone: 'ok' } };

const Bars = () => (
  <div className="flex flex-col gap-5">
    <Progress
      size="lg"
      max={1_300_000}
      label="Month against plan"
      valueText="$684K of $1.24M plan"
      segments={[
        { value: 498_000, tone: 'viz', label: 'Booked: $498,000' },
        { value: 186_000, tone: 'warn', label: 'Promised: $186,000' },
      ]}
      marker={1_240_000}
      markerLabel="Plan $1,240,000"
    />
    <Progress
      size="lg"
      max={320_000}
      label="Spend by category"
      segments={[
        { value: 89_000, color: 'var(--viz-1)', label: 'AI inference' },
        { value: 59_000, color: 'var(--viz-2)', label: 'Cloud' },
        { value: 51_000, color: 'var(--viz-3)', label: 'Paid marketing' },
        { value: 39_000, color: 'var(--viz-4)', label: 'Contractors' },
      ]}
      marker={260_000}
      markerLabel="Usual by now"
    />
    <Progress size="xs" value={0.45} max={1} marker={0.8} markerLabel="Usual" tone="loss" label="Against normal" />
  </div>
);

/** `segments` draws the fill in parts on one scale (a stacked bar); `marker` adds a reference tick (a target, a plan). */
export const SegmentsAndMarker: Story = {
  render: () => <Bars />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('progressbar', { name: 'Month against plan' })).toHaveAttribute(
      'aria-valuetext',
      '$684K of $1.24M plan',
    );
    await expect(canvasElement.querySelectorAll('[data-jk-part="marker"]')).toHaveLength(3);
  },
};
export const SegmentsAndMarkerDark: Story = { render: () => <Bars />, globals: { theme: 'dark' } };
/** Parts that add up to more than `max`, zero and negative parts, and a tick past the end. */
export const SegmentsEdge: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      <Progress
        size="lg"
        max={100}
        label="Over the scale"
        segments={[{ value: 90 }, { value: 80, tone: 'warn' }]}
        marker={400}
      />
      <Progress
        size="lg"
        max={100}
        label="Zero and negative parts"
        segments={[{ value: 0 }, { value: -20 }, { value: 4, tone: 'loss' }]}
        marker={0}
      />
      <Progress size="lg" max={0} label="No scale" segments={[]} />
    </div>
  ),
};
