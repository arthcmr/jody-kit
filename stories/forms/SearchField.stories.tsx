import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { SearchField } from 'jody-kit/forms';

const paper = (Story: () => ReactElement) => (
  <div className="rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = {
  title: 'Forms/SearchField',
  decorators: [paper],
  component: SearchField,
  args: { label: 'Search to add' },
} satisfies Meta<typeof SearchField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Variants: Story = {
  render: (args) => (
    <div className="flex max-w-sm flex-col gap-3 rounded-2xl bg-panel p-4">
      <SearchField {...args} variant="filled" />
      <SearchField {...args} variant="outlined" label="Search templates, widgets and more" defaultValue="note" />
      <SearchField {...args} variant="bordered" defaultValue="with text" />
      <SearchField {...args} variant="bordered" loading defaultValue="loading" />
      <SearchField {...args} variant="filled" disabled defaultValue="disabled" />
      <SearchField {...args} variant="bordered" aria-invalid defaultValue="invalid" />
    </div>
  ),
};

export const ClearAndSubmit: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const i = c.getByRole('searchbox');
    await userEvent.type(i, 'hello');
    await userEvent.click(c.getByLabelText('Clear search'));
    await expect(i).toHaveValue('');
    await expect(i).toHaveFocus();
  },
};
