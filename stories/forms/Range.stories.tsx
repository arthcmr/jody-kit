import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { NumberStepper, Range, RangeDual } from 'jody-kit/forms';
import { useState } from 'react';

const paper = (Story: () => ReactElement) => (
  <div className="rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = { title: 'Forms/Range', decorators: [paper], component: Range, args: { label: 'Volume' } } satisfies Meta<
  typeof Range
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const States: Story = {
  render: (args) => (
    <div className="flex max-w-sm flex-col gap-6">
      <Range {...args} defaultValue={60} />
      <Range {...args} defaultValue={0} label="Empty" />
      <Range {...args} defaultValue={100} label="Full" />
      <Range {...args} defaultValue={40} label="Small" size="sm" />
      <Range {...args} defaultValue={40} label="Disabled" disabled />
      <Range {...args} defaultValue={40} label="Invalid" aria-invalid />
    </div>
  ),
};

export const TicksAndValue: Story = {
  render: (args) => (
    <div className="flex max-w-sm flex-col gap-10 pb-8">
      <Range {...args} defaultValue={50} ticks={25} tickLabels showValue={(v) => `${v}%`} />
      <Range {...args} label="Steps" min={0} max={10} defaultValue={4} ticks showValue />
    </div>
  ),
};

export const Dual: Story = {
  render: function Render() {
    const [v, setV] = useState<[number, number]>([20, 70]);
    return (
      <div className="flex max-w-sm flex-col gap-10 pb-8">
        <RangeDual
          label="Price"
          value={v}
          onChange={setV}
          minDistance={10}
          showValue={(n) => `$${n}`}
          ticks={25}
          tickLabels
        />
        <RangeDual label="Small" size="sm" defaultValue={[10, 90]} />
        <RangeDual label="Disabled" disabled defaultValue={[30, 60]} />
      </div>
    );
  },
};

export const RangeKeyboard: Story = {
  render: (args) => (
    <div className="max-w-sm">
      <Range {...args} defaultValue={50} showValue />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const r = within(canvasElement).getByRole('slider', { name: 'Volume' }) as HTMLInputElement;
    r.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect(r.value).toBe('52');
    await userEvent.keyboard('{PageUp}');
    await expect(r.value).toBe('62');
    await userEvent.keyboard('{Home}');
    await expect(r.value).toBe('0');
    await userEvent.keyboard('{End}');
    await expect(r.value).toBe('100');
  },
};

export const DualKeyboard: Story = {
  render: () => (
    <div className="max-w-sm">
      <RangeDual label="Price" defaultValue={[20, 40]} minDistance={10} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const lo = c.getByRole('slider', { name: 'Minimum' }) as HTMLInputElement;
    const hi = c.getByRole('slider', { name: 'Maximum' }) as HTMLInputElement;
    lo.focus();
    await userEvent.keyboard('{End}');
    await expect(lo.value).toBe('30');
    hi.focus();
    await userEvent.keyboard('{Home}');
    await expect(hi.value).toBe('40');
  },
};

export const Stepper: Story = {
  render: function Render() {
    const [v, setV] = useState<number | null>(14);
    return (
      <div className="flex flex-col items-start gap-3">
        <NumberStepper label="Text size" value={v} onChange={setV} min={8} max={96} allowEmpty placeholder="Auto" />
        <NumberStepper label="Medium" size="md" defaultValue={3} min={0} max={5} suffix="px" />
        <NumberStepper label="Disabled" disabled defaultValue={10} />
        <NumberStepper label="Invalid" aria-invalid defaultValue={10} />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const s = within(canvasElement).getByRole('spinbutton', { name: 'Text size' });
    await userEvent.click(s);
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    await expect(s).toHaveValue('16');
    await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
    await expect(s).toHaveValue('8');
    await userEvent.clear(s);
    await userEvent.type(s, '500{Enter}');
    await expect(s).toHaveValue('96');
    await userEvent.click(within(canvasElement).getAllByLabelText('Decrease')[0]!);
    await expect(s).toHaveValue('95');
  },
};
