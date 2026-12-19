import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Input } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/Input',
  component: Input,
  args: { placeholder: 'Type here', 'aria-label': 'Field' },
} satisfies Meta<typeof Input>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
export const States: Story = {
  render: (args) => (
    <div className="flex max-w-sm flex-col gap-3">
      <Input {...args} aria-label="Default" />
      <Input {...args} aria-label="With value" defaultValue="Northbank" />
      <Input {...args} aria-label="Disabled" disabled defaultValue="Disabled" />
      <Input {...args} aria-label="Invalid" aria-invalid defaultValue="not an email" />
      <Input {...args} aria-label="Password" type="password" defaultValue="secret" />
    </div>
  ),
};
export const WidthClasses: Story = {
  render: (args) => (
    <div className="flex max-w-md items-center gap-2">
      <Input {...args} aria-label="w-24" className="w-24" type="number" defaultValue="12" />
      <Input {...args} aria-label="w-28" className="w-28" type="time" />
      <Input {...args} aria-label="flex-1" className="flex-1" />
    </div>
  ),
};
export const TypeTest: Story = {
  play: async ({ canvasElement }) => {
    const i = within(canvasElement).getByLabelText('Field');
    await userEvent.type(i, 'hello');
    await expect(i).toHaveValue('hello');
  },
};
