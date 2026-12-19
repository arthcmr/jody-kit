import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { Combobox, Field, type ComboboxOption } from 'jody-kit/forms';

const FONTS: ComboboxOption[] = ['Sans', 'Serif', 'Mono', 'Handwriting', 'Rounded', 'Display'].map((l) => ({
  value: l.toLowerCase(),
  label: l,
}));
const paper = (Story: () => ReactElement) => (
  <div className="rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = {
  title: 'Forms/Combobox',
  decorators: [paper],
  component: Combobox,
  parameters: { layout: 'centered' },
  args: { label: 'Font', options: FONTS },
} satisfies Meta<typeof Combobox>;
export default meta;
type Story = StoryObj<typeof meta>;

export const States: Story = {
  render: (args) => (
    <div className="flex w-72 flex-col gap-3">
      <Combobox {...args} placeholder="Default" />
      <Combobox {...args} defaultValue="mono" clearable label="With value" />
      <Combobox {...args} disabled defaultValue="serif" label="Disabled" />
      <Combobox {...args} aria-invalid label="Invalid" />
      <Field label="In a field" help="Type to filter">
        <Combobox options={FONTS} />
      </Field>
    </div>
  ),
};

export const Open: Story = {
  render: (args) => (
    <div className="h-72 w-72">
      <Combobox {...args} defaultValue="serif" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox'));
    await expect(await screen.findByRole('listbox')).toBeInTheDocument();
  },
};

const CITIES = ['Lisbon', 'Lima', 'Lagos', 'Lyon', 'Leeds', 'Lahore', 'Larissa'];
export const Async: Story = {
  render: () => (
    <div className="h-72 w-72">
      <Combobox
        label="City"
        placeholder="Search cities"
        onSearch={async (q, signal) => {
          await new Promise((r) => setTimeout(r, 250));
          if (signal.aborted) return [];
          return CITIES.filter((c) => c.toLowerCase().includes(q.toLowerCase())).map((c) => ({
            value: c,
            label: c,
            description: 'Example city',
          }));
        }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const cb = within(canvasElement).getByRole('combobox');
    await userEvent.click(cb);
    await userEvent.type(cb, 'li');
    await waitFor(() => expect(screen.getByRole('option', { name: /Lisbon/ })).toBeInTheDocument());
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(cb).toHaveValue('Lima');
  },
};

export const Keyboard: Story = {
  render: (args) => (
    <div className="h-72 w-72">
      <Combobox {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const cb = within(canvasElement).getByRole('combobox');
    await userEvent.click(cb);
    await userEvent.keyboard('{Escape}{ArrowDown}');
    await expect(cb).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await expect(cb).toHaveValue('Mono');
    await expect(cb).toHaveAttribute('aria-expanded', 'false');
    await userEvent.clear(cb);
    await userEvent.type(cb, 'sa');
    await expect(screen.getAllByRole('option')).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await expect(cb).toHaveValue('Mono');
  },
};
