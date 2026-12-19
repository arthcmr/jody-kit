import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Progress, type ProgressSize, type ProgressTone } from 'jody-kit/primitives';

const SIZES: ProgressSize[] = ['xs', 'sm', 'md'];
const TONES: ProgressTone[] = ['accent', 'ok', 'warn', 'loss', 'viz', 'neutral'];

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
