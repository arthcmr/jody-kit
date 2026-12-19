import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Avatar, Button, ListRow, type ListRowVariant } from 'jody-kit/primitives';

const VARIANTS: ListRowVariant[] = ['filled', 'plain', 'divided'];

// Known fidelity issue: jody-app fades finished rows to opacity .45 (`li.done` in TestCard.jsx), under AA contrast. Only on stories that show it.
const DIMMED_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Primitives/ListRow',
  component: ListRow,
  args: { title: 'Budget sign-off', subtitle: 'From Sam, Finance', onClick: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: VARIANTS },
    density: { control: 'inline-radio', options: ['compact', 'default'] },
  },
  decorators: [
    (S) => (
      <div className="w-[300px]">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Reference: the brief card row in cursors/TestCard.jsx (grey fill, title, subtitle, trailing pill). Also widget list rows and page rows.',
      },
    },
  },
} satisfies Meta<typeof ListRow>;
export default meta;
type Story = StoryObj<typeof meta>;

const Act = ({ children }: { children: string }) => (
  <Button size="sm" shape="pill" variant="outline">
    {children}
  </Button>
);

export const Playground: Story = { args: { trailing: <Act>Approve</Act> } };

export const BriefCard: Story = {
  name: 'Brief card rows',
  parameters: DIMMED_KNOWN,
  render: () => {
    const rows = [
      ['Budget sign-off', 'From Sam, Finance', 'Approve'],
      ['Investor update draft', 'Ready for review', 'Open'],
      ['Thursday 1:1 clash', 'Two meetings at 3pm', 'Fix'],
    ];
    return (
      <div className="flex flex-col gap-2 rounded-[28px] bg-[color:var(--panel)] p-5">
        {rows.map(([t, s, a], i) => (
          <ListRow key={t} title={t} subtitle={s} trailing={<Act>{i === 1 ? 'Done' : a!}</Act>} dimmed={i === 1} />
        ))}
      </div>
    );
  },
};

export const States: Story = {
  parameters: DIMMED_KNOWN,
  render: () => (
    <div className="flex flex-col gap-2">
      <ListRow title="Default" subtitle="Subtitle" />
      <ListRow title="Clickable" subtitle="Hover me" onClick={() => {}} />
      <ListRow title="Selected" subtitle="Current page" onClick={() => {}} selected />
      <ListRow title="Dimmed" subtitle="Already done" dimmed />
      <ListRow title="Disabled" subtitle="Not available" onClick={() => {}} disabled />
    </div>
  ),
};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      {VARIANTS.map((v) => (
        <div key={v}>
          <div className="mb-1 text-[11px] uppercase tracking-wide text-[color:var(--mute)]">{v}</div>
          <div className="rounded-2xl bg-[color:var(--panel)] py-1">
            <ListRow
              variant={v}
              title="Inbox zero"
              subtitle="3 threads"
              onClick={() => {}}
              trailing={<span className="text-[12px] text-[color:var(--mute)]">2m</span>}
            />
            <ListRow
              variant={v}
              title="Calendar"
              subtitle="Next: standup"
              onClick={() => {}}
              selected={v === 'plain'}
            />
          </div>
        </div>
      ))}
    </div>
  ),
};

export const Density: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <ListRow title="Default density" subtitle="Subtitle" />
      <ListRow title="Compact density" subtitle="Subtitle" density="compact" />
      <ListRow variant="plain" title="Plain default" />
      <ListRow variant="plain" title="Plain compact" density="compact" />
    </div>
  ),
};

export const WithAvatar: Story = {
  args: {
    variant: 'divided',
    title: 'Ada Lovelace',
    subtitle: 'Can we move the review to Thursday?',
    leading: <Avatar name="Ada Lovelace" />,
    truncate: true,
  },
};

export const Truncated: Story = {
  args: {
    truncate: true,
    title: 'A very long title that would normally wrap onto a second line in the card',
    subtitle: 'And an equally long subtitle that gets cut off with an ellipsis',
  },
};

export const Wrapping: Story = {
  args: {
    title: 'A very long title that wraps onto a second line in the card, as the brief card does',
    subtitle: 'Subtitle',
  },
};

export const ClickTest: Story = {
  render: function Render() {
    const [sel, setSel] = useState('a');
    return (
      <div className="flex flex-col gap-2">
        {['a', 'b'].map((k) => (
          <ListRow
            key={k}
            title={`Row ${k}`}
            selected={sel === k}
            onClick={() => setSel(k)}
            trailing={<button className="focus-ring text-xs">Act {k}</button>}
          />
        ))}
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Row b' }));
    await expect(c.getByRole('button', { name: 'Row b' }).closest('[data-jk="list-row"]')).toHaveAttribute(
      'aria-current',
      'true',
    );
    await expect(c.getByRole('button', { name: 'Row a' }).closest('[data-jk="list-row"]')).not.toHaveAttribute(
      'aria-current',
    );
    c.getByRole('button', { name: 'Row a' }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(c.getByRole('button', { name: 'Row a' }).closest('[data-jk="list-row"]')).toHaveAttribute(
      'aria-current',
      'true',
    );
  },
};
