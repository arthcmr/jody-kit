import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Select } from 'jody-kit/primitives';

const OPTIONS = (
  <>
    <option value="light">Light</option>
    <option value="dark">Dark</option>
    <option value="system">System</option>
  </>
);
const meta = {
  title: 'Primitives/Select',
  component: Select,
  args: { 'aria-label': 'Theme', children: OPTIONS },
} satisfies Meta<typeof Select>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
export const States: Story = {
  render: (args) => (
    <div className="flex max-w-sm flex-col gap-3">
      <Select {...args} aria-label="Default" />
      <Select {...args} aria-label="Fixed width" className="w-40" defaultValue="dark" />
      <Select {...args} aria-label="Disabled" disabled />
    </div>
  ),
};
export const SelectTest: Story = {
  play: async ({ canvasElement }) => {
    const s = within(canvasElement).getByRole('combobox', { name: 'Theme' });
    await userEvent.selectOptions(s, 'dark');
    await expect(s).toHaveValue('dark');
  },
};
