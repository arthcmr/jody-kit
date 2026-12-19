import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Checkbox, Radio, RadioGroup } from 'jody-kit/forms';
import { useState } from 'react';

const paper = (Story: () => ReactElement) => (
  <div className="rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = { title: 'Forms/Checkbox and radio', decorators: [paper], component: Checkbox } satisfies Meta<
  typeof Checkbox
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const CheckboxStates: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <Checkbox label="Unchecked" />
      <Checkbox label="Checked" defaultChecked />
      <Checkbox label="Indeterminate" indeterminate />
      <Checkbox label="Disabled" disabled />
      <Checkbox label="Disabled and checked" disabled defaultChecked />
      <Checkbox label="Invalid" aria-invalid />
      <Checkbox label="With description" description="Shown under the label" />
      <Checkbox label="Large" size="lg" defaultChecked />
      <div className="flex gap-3 rounded-2xl p-4" style={{ background: 'var(--acc-soft)' }}>
        <Checkbox aria-label="On a card" defaultChecked ink="var(--acc-ink)" />
        <span>Sub-note on a colored card</span>
      </div>
    </div>
  ),
};

export const Indeterminate: Story = {
  render: function Render() {
    const [items, setItems] = useState([true, false, false]);
    const all = items.every(Boolean);
    const some = items.some(Boolean);
    return (
      <div className="flex flex-col gap-2">
        <Checkbox
          label="All steps"
          checked={all}
          indeterminate={some && !all}
          onChange={(c) => setItems(items.map(() => c))}
        />
        {items.map((v, i) => (
          <Checkbox
            key={i}
            className="ml-6"
            label={`Step ${i + 1}`}
            checked={v}
            onChange={(c) => setItems(items.map((x, j) => (j === i ? c : x)))}
          />
        ))}
      </div>
    );
  },
};

export const Radios: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <Radio name="r" value="a" label="Native radio A" defaultChecked />
      <Radio name="r" value="b" label="Native radio B" />
      <Radio name="r" value="c" label="Disabled" disabled />
    </div>
  ),
};

const SIZES = [
  { value: 'main', label: 'Main' },
  { value: 'small', label: 'Small', title: 'A task with steps stays Main' },
  { value: 'x', label: 'Disabled', disabled: true },
];
export const Groups: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      <RadioGroup label="Card size" variant="segmented" options={SIZES} defaultValue="main" />
      <RadioGroup
        label="Layout"
        options={[
          { value: 'a', label: 'List', description: 'One per row' },
          { value: 'b', label: 'Grid' },
          { value: 'c', label: 'Off', disabled: true },
        ]}
        defaultValue="a"
      />
      <RadioGroup label="Horizontal" orientation="horizontal" options={SIZES.slice(0, 2)} defaultValue="small" />
      <RadioGroup
        label="Updates"
        variant="choice"
        options={[
          { value: '1', label: 'Daily' },
          { value: '2', label: 'Weekly' },
          { value: '3', label: 'Never' },
        ]}
        defaultValue="2"
      />
      <RadioGroup label="Disabled group" variant="segmented" disabled options={SIZES} defaultValue="main" />
    </div>
  ),
};

export const RadioKeyboard: Story = {
  render: () => <RadioGroup label="Card size" variant="segmented" options={SIZES} defaultValue="main" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const main = c.getByRole('radio', { name: 'Main' });
    await userEvent.tab();
    await expect(main).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(c.getByRole('radio', { name: 'Small' })).toBeChecked();
    await expect(c.getByRole('radio', { name: 'Small' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}'); // skips the disabled one, wraps
    await expect(main).toBeChecked();
    await userEvent.keyboard('{End}');
    await expect(c.getByRole('radio', { name: 'Small' })).toHaveFocus();
  },
};
