import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Button, Badge } from 'jody-kit/primitives';
import { Field, FileDrop, Input, PassphraseField, SecretField, TextArea, useFormState } from 'jody-kit/forms';
import { useState } from 'react';

const paper = (Story: () => ReactElement) => (
  <div className="rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = {
  title: 'Forms/Secrets, files and form state',
  decorators: [paper],
  component: SecretField,
  parameters: { layout: 'centered' },
} satisfies Meta<typeof SecretField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Secret: Story = {
  render: function Render() {
    const [hint, setHint] = useState('');
    return (
      <div className="flex w-80 flex-col gap-3">
        <Field label="API key" help="Pasted keys are checked for a provider">
          <SecretField
            placeholder="Paste your API key"
            onDetect={(v) => setHint(v.startsWith('sk-or-') ? 'OpenRouter' : 'Unknown')}
          />
        </Field>
        {hint && <Badge tone="info">Looks like {hint}</Badge>}
        <Field label="Invalid" error="That key was rejected">
          <SecretField defaultValue="sk-demo" />
        </Field>
        <Field label="Disabled" disabled>
          <SecretField defaultValue="sk-demo" />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const i = c.getAllByLabelText(/API key/)[0]!;
    await userEvent.type(i, 'abc');
    await expect(i).toHaveAttribute('type', 'password');
    await userEvent.click(c.getAllByRole('button', { name: 'Show' })[0]!);
    await expect(i).toHaveAttribute('type', 'text');
  },
};

export const Passphrase: Story = {
  render: () => (
    <div className="flex w-80 flex-col gap-4">
      <Field label="Recovery passphrase">
        <PassphraseField defaultValue="correct horse battery staple" />
      </Field>
      <Field label="Weak">
        <PassphraseField defaultValue="hunter2" />
      </Field>
      <Field label="Empty">
        <PassphraseField />
      </Field>
      <Field label="Unlock">
        <PassphraseField mode="unlock" />
      </Field>
    </div>
  ),
};

export const Files: Story = {
  render: function Render() {
    const [names, setNames] = useState<string[]>([]);
    return (
      <div className="flex w-96 flex-col gap-3">
        <FileDrop multiple accept="image/*,.pdf" hint="Images or PDF" onFiles={(f) => setNames(f.map((x) => x.name))} />
        <p className="text-[12.5px] text-mute">{names.length ? names.join(', ') : 'Nothing chosen'}</p>
        <FileDrop disabled onFiles={() => {}} title="Disabled" />
        <FileDrop aria-invalid onFiles={() => {}} title="Invalid" hint="Pick a file" />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const input = canvasElement.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, new File(['x'], 'a.png', { type: 'image/png' }));
    await expect(c.getByText('a.png')).toBeInTheDocument();
  },
};

export const FormState: Story = {
  render: function Render() {
    const [saved, setSaved] = useState('');
    const form = useFormState({
      initialValues: { name: '', bio: '' },
      validate: (v) => ({ name: v.name.trim().length < 2 ? 'Use at least 2 characters' : undefined }),
      onSubmit: async (v) => {
        await new Promise((r) => setTimeout(r, 200));
        setSaved(`Saved ${v.name}`);
      },
    });
    return (
      <form onSubmit={form.handleSubmit} noValidate className="flex w-80 flex-col gap-3">
        <Field label="Name" required error={form.errors.name}>
          <Input
            value={form.values.name}
            onChange={(e) => form.setValue('name', e.target.value)}
            onBlur={() => form.setTouched('name')}
          />
        </Field>
        <Field label="Bio">
          <TextArea autoGrow {...(({ error: _e, ...p }) => p)(form.bind('bio'))} />
        </Field>
        <Button type="submit" disabled={form.submitting}>
          {form.submitting ? 'Saving' : 'Save'}
        </Button>
        {saved && (
          <p role="status" className="text-[12.5px] text-ink-3">
            {saved}
          </p>
        )}
      </form>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Save' }));
    await expect(await c.findByText('Use at least 2 characters')).toBeInTheDocument();
    await userEvent.type(c.getByLabelText(/Name/), 'Ada');
    await userEvent.click(c.getByRole('button', { name: 'Save' }));
    await expect(await c.findByText('Saved Ada', undefined, { timeout: 3000 })).toBeInTheDocument();
  },
};
