import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Field, Input, Select, TextArea, Toggle } from 'jody-kit/forms';
import { useState } from 'react';

const paper = (Story: () => ReactElement) => (
  <div className="rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = { title: 'Forms/Field', decorators: [paper], component: Field, args: { children: null } } satisfies Meta<
  typeof Field
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const States: Story = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-5">
      <Field label="Name" help="Shown on your profile">
        <Input placeholder="Default" />
      </Field>
      <Field label="Email" required error="Enter a valid email">
        <Input defaultValue="not an email" />
      </Field>
      <Field label="Plan" disabled>
        <Select defaultValue="free">
          <option value="free">Free</option>
        </Select>
      </Field>
      <Field label="Notes" help="Plain text only">
        <TextArea autoGrow placeholder="Grows with the text" />
      </Field>
    </div>
  ),
};

export const Horizontal: Story = {
  render: function Render() {
    const [on, setOn] = useState(true);
    return (
      <div className="max-w-xl">
        <Field label="Daily brief" help="A short summary each morning" orientation="horizontal">
          <Toggle label="Daily brief" checked={on} onChange={setOn} />
        </Field>
        <Field label="Display name" orientation="horizontal" error="Too short">
          {(p) => <Input {...p} className="w-48" defaultValue="A" />}
        </Field>
      </div>
    );
  },
};
