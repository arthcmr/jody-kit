import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import {
  ColorPicker,
  ColorSwatches,
  CustomColor,
  sectionFillSwatches,
  sectionStrokeSwatches,
  stickySwatches,
} from 'jody-kit/forms';
import { useState } from 'react';

const paper = (Story: () => ReactElement) => (
  <div className="rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = { title: 'Forms/Color', decorators: [paper], component: ColorSwatches } satisfies Meta<
  typeof ColorSwatches
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Swatches: Story = {
  args: { colors: stickySwatches() },
  render: function Render() {
    const [a, setA] = useState<string | null>('butter');
    const [b, setB] = useState<string | null>('blue');
    const [c, setC] = useState<string | null>('#FFFFFF');
    return (
      <div className="flex flex-col gap-5 rounded-2xl bg-panel p-5">
        <ColorSwatches label="Sticky colors" colors={stickySwatches()} value={a} onChange={setA} columns={5} />
        <ColorSwatches label="Stroke" colors={sectionStrokeSwatches()} value={b} onChange={setB} size="sm" />
        <ColorSwatches
          label="Fill, rounded"
          colors={sectionFillSwatches()}
          value={c}
          onChange={setC}
          shape="rounded"
          size="sm"
        />
        <ColorSwatches label="Disabled" colors={stickySwatches().slice(0, 4)} value="pink" disabled />
      </div>
    );
  },
};

export const Picker: Story = {
  args: { colors: [] },
  render: function Render() {
    const [v, setV] = useState<string | null>('mint');
    return (
      <div className="w-[560px] rounded-2xl border border-pline bg-panel p-5">
        <ColorPicker value={v} onPick={(c) => setV(c)} />
        <p className="mt-3 text-[12.5px] text-mute">Value: {v}</p>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('radio', { name: 'Coral' }));
    await expect(c.getByRole('radio', { name: 'Coral' })).toBeChecked();
    await userEvent.click(c.getByRole('button', { name: 'Custom color' }));
    await expect(c.getByRole('group', { name: 'Custom color' })).toBeInTheDocument();
  },
};

export const PickerCustomOpen: Story = {
  args: { colors: [] },
  render: function Render() {
    const [v, setV] = useState<string | null>('#0B99FF');
    return (
      <div className="w-[520px] rounded-2xl border border-pline bg-panel p-5">
        <ColorPicker value={v} onPick={(c) => setV(c)} placement="below" />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Custom color' }));
  },
};

export const CustomPanel: Story = {
  args: { colors: [] },
  render: () => <CustomColor value="#FF5B14" onChange={() => {}} />,
};
