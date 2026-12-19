import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { FilterChip } from 'jody-kit/primitives';

const KINDS = ['All', 'Email', 'Calendar', 'Tasks'];

function Single() {
  const [on, setOn] = useState('All');
  return (
    <div role="group" aria-label="Show" className="flex gap-1.5">
      {KINDS.map((k) => (
        <FilterChip key={k} selected={on === k} onSelectedChange={() => setOn(k)} count={k === 'Email' ? 3 : undefined}>
          {k}
        </FilterChip>
      ))}
    </div>
  );
}
function Multi() {
  const [on, setOn] = useState<string[]>(['Email']);
  return (
    <div role="group" aria-label="Categories" className="flex gap-1.5">
      {KINDS.slice(1).map((k) => (
        <FilterChip
          key={k}
          size={28}
          selected={on.includes(k)}
          onSelectedChange={(n) => setOn((s) => (n ? [...s, k] : s.filter((x) => x !== k)))}
        >
          {k}
        </FilterChip>
      ))}
    </div>
  );
}

const meta = {
  title: 'Primitives/FilterChip',
  component: FilterChip,
  args: { selected: false, children: 'Email' },
} satisfies Meta<typeof FilterChip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SingleAndMulti: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Single />
      <Multi />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const show = within(c.getByRole('group', { name: 'Show' }));
    await userEvent.click(show.getByRole('button', { name: 'Calendar' }));
    await expect(show.getByRole('button', { name: 'Calendar' })).toHaveAttribute('aria-pressed', 'true');
    await expect(show.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false');
    const multi = within(c.getByRole('group', { name: 'Categories' }));
    multi.getByRole('button', { name: 'Tasks' }).focus();
    await userEvent.keyboard(' ');
    await expect(multi.getByRole('button', { name: 'Tasks' })).toHaveAttribute('aria-pressed', 'true');
    await expect(multi.getByRole('button', { name: 'Email' })).toHaveAttribute('aria-pressed', 'true');
  },
};
