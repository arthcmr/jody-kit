import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, KeyValueRow } from 'jody-kit/primitives';

const meta = {
  title: 'Primitives/KeyValueRow',
  component: KeyValueRow,
  args: { label: 'Created', children: 'Nov 20, 2026' },
  decorators: [
    (S) => (
      <div className="w-80">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Inspector property row (`grid`) and settings row (`split`). Source: focus/Inspector.jsx, settings/bits.jsx.',
      },
    },
  },
} satisfies Meta<typeof KeyValueRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Grid: Story = {
  render: () => (
    <div className="rounded-2xl bg-[color:var(--panel)] px-4 py-2">
      <KeyValueRow label="Type">Sticky note</KeyValueRow>
      <KeyValueRow label="Created" divided>
        Nov 20, 2026
      </KeyValueRow>
      <KeyValueRow label="Owner" divided>
        Sam Rivera
      </KeyValueRow>
      <KeyValueRow label="Notes" divided>
        A long value that should wrap onto a second line instead of overflowing the panel.
      </KeyValueRow>
    </div>
  ),
};

export const WideLabel: Story = { args: { label: 'Last modified by', labelWidth: 130, children: 'Sam' } };

export const Split: Story = {
  render: () => (
    <div className="rounded-2xl bg-[color:var(--panel)] px-4 py-1">
      <KeyValueRow layout="split" label="Jody on every page" hint="Needs a browser permission">
        <input type="checkbox" aria-label="Jody on every page" />
      </KeyValueRow>
      <KeyValueRow layout="split" label="API key" hint="Saved on this device" divided>
        <Button size="sm">Remove</Button>
      </KeyValueRow>
    </div>
  ),
};

export const HideEmpty: Story = {
  render: () => (
    <div>
      <KeyValueRow label="Owner" hideEmpty>
        {''}
      </KeyValueRow>
      <KeyValueRow label="Status" hideEmpty>
        Open
      </KeyValueRow>
    </div>
  ),
};
