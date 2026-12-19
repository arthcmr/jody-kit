import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProgressRing, type ProgressTone } from 'jody-kit/primitives';

const TONES: ProgressTone[] = ['accent', 'ok', 'warn', 'loss', 'viz', 'neutral'];

const meta = {
  title: 'Primitives/ProgressRing',
  component: ProgressRing,
  args: { value: 65, label: 'Upload' },
  argTypes: { value: { control: { type: 'range', min: 0, max: 100 } }, tone: { control: 'select', options: TONES } },
  parameters: { docs: { description: { component: 'Circular progress. New in the kit; same tokens as the bar.' } } },
} satisfies Meta<typeof ProgressRing>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-4">
      {[20, 28, 40, 56, 72].map((s) => (
        <ProgressRing key={s} {...args} size={s} />
      ))}
    </div>
  ),
};

export const Tones: Story = {
  render: (args) => (
    <div className="flex items-center gap-4">
      {TONES.map((t) => (
        <ProgressRing key={t} {...args} size={40} tone={t} label={t} />
      ))}
    </div>
  ),
};

export const WithCenterText: Story = { args: { size: 56, value: 65, children: '65%' } };
export const Empty: Story = { args: { size: 40, value: 0 } };
export const Complete: Story = { args: { size: 40, value: 100, tone: 'ok', children: 'OK' } };
