import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { DurationField, SegmentClock } from 'jody-kit/forms';
import { useState } from 'react';

const paper = (Story: () => ReactElement) => (
  <div className="rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = {
  title: 'Forms/Duration and clock',
  decorators: [paper],
  component: SegmentClock,
  args: { seconds: 1500 },
} satisfies Meta<typeof SegmentClock>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Clock: Story = {
  render: () => (
    <div className="flex flex-col items-start gap-5">
      <SegmentClock seconds={25 * 60} size="lg" />
      <SegmentClock seconds={25 * 60 + 5} />
      <SegmentClock seconds={59} size="sm" />
    </div>
  ),
};

function Editable({ size }: { size?: 'sm' | 'md' }) {
  const [v, setV] = useState(25 * 60);
  return (
    <div className="w-72 rounded-2xl bg-panel p-4">
      <DurationField value={v} onChange={setV} size={size} />
    </div>
  );
}

export const Editing: Story = {
  render: () => <Editable />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /Timer 25:00/ }));
    const i = c.getByRole('textbox');
    await userEvent.clear(i);
    await userEvent.type(i, '1h30{Enter}');
    await expect(c.getByRole('button', { name: /Timer 90:00/ })).toBeInTheDocument();
  },
};

export const EditingInvalid: Story = {
  render: () => <Editable />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button'));
    await userEvent.clear(c.getByRole('textbox'));
    await userEvent.type(c.getByRole('textbox'), 'abc{Enter}');
    await expect(c.getByRole('alert')).toBeInTheDocument();
  },
};

export const Compact: Story = { render: () => <Editable size="sm" /> };
export const Disabled: Story = {
  render: () => (
    <div className="w-72">
      <DurationField value={600} onChange={() => {}} disabled />
    </div>
  ),
};
