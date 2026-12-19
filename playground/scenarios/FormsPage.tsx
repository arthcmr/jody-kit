// Forms: a profile and preferences form built from the kit's form controls, with validation (useFormState), a submit that
// resolves after a short delay, and a status line. Single column on a phone, two columns from 768 px.
import { useState } from 'react';
import { Button } from 'jody-kit/primitives';
import { Notice } from 'jody-kit/feedback';
import {
  Checkbox,
  Combobox,
  DateField,
  Field,
  FileDrop,
  Input,
  PassphraseField,
  RadioGroup,
  Range,
  SecretField,
  Select,
  TextArea,
  Toggle,
  useFormState,
} from 'jody-kit/forms';
import { TODAY } from './orders';

const TEAMS = ['Design', 'Engineering', 'Finance', 'Operations', 'Support'].map((t) => ({
  value: t.toLowerCase(),
  label: t,
}));
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Values extends Record<string, unknown> {
  name: string;
  email: string;
  team: string | null;
  role: string;
  start: string;
  bio: string;
  plan: string;
  digest: boolean;
  focus: number;
  terms: boolean;
}

export function FormsPage() {
  const [saved, setSaved] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [strong, setStrong] = useState(false);
  const form = useFormState<Values>({
    initialValues: {
      name: '',
      email: '',
      team: null,
      role: 'member',
      start: '',
      bio: '',
      plan: 'team',
      digest: true,
      focus: 45,
      terms: false,
    },
    validate: (v) => ({
      name: v.name.trim().length < 2 ? 'Use at least 2 characters' : undefined,
      email: EMAIL.test(v.email) ? undefined : 'Enter a valid email address',
      team: v.team ? undefined : 'Choose a team',
      terms: v.terms ? undefined : 'Accept the terms to continue',
    }),
    onSubmit: async (v) => {
      await new Promise((r) => setTimeout(r, 120));
      setSaved(`Saved ${v.name} (${v.email})`);
    },
  });
  const strip = <T extends { error?: unknown }>(p: T) => {
    const { error: _e, ...rest } = p;
    return rest;
  };

  return (
    <main data-pg="forms" className="min-h-full bg-paper-2 px-3 py-4 sm:px-6">
      <form
        onSubmit={form.handleSubmit}
        noValidate
        aria-label="Profile"
        className="mx-auto flex max-w-[860px] flex-col gap-5 rounded-2xl bg-paper p-4 shadow-card sm:p-6"
      >
        <header>
          <h1 className="text-[22px] font-semibold text-ink">Your profile</h1>
          <p className="text-[13px] text-ink-3">Fields validate when you leave them and again on save.</p>
        </header>
        {form.submitted && !form.isValid && <Notice tone="warn">Fix the highlighted fields to save.</Notice>}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Name" required error={form.errors.name}>
            <Input
              {...strip(form.bind('name'))}
              onChange={(e) => form.setValue('name', e.target.value)}
              placeholder="Maya Example"
            />
          </Field>
          <Field label="Email" required error={form.errors.email}>
            <Input
              {...strip(form.bind('email'))}
              type="email"
              onChange={(e) => form.setValue('email', e.target.value)}
              placeholder="maya@example.com"
            />
          </Field>
          <Field label="Team" required error={form.errors.team}>
            <Combobox
              options={TEAMS}
              value={form.values.team}
              onChange={(v) => form.setValue('team', v)}
              placeholder="Search teams"
              clearable
            />
          </Field>
          <Field label="Role">
            <Select value={form.values.role} onChange={(e) => form.setValue('role', e.target.value)}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
              <option value="guest">Guest</option>
            </Select>
          </Field>
          <Field label="Start date" help="Today is Jan 15, 2026">
            <DateField
              value={form.values.start}
              onChange={(v) => form.setValue('start', v ?? '')}
              today={TODAY}
              locale="en-US"
            />
          </Field>
          <Field label="Daily focus time" help="Minutes per day">
            <Range
              label="Daily focus time"
              min={15}
              max={120}
              step={5}
              value={form.values.focus}
              onChange={(v) => form.setValue('focus', v)}
              showValue={(n) => `${n} min`}
            />
          </Field>
          <div className="md:col-span-2">
            <Field label="About you" help="Plain text only">
              <TextArea
                autoGrow
                value={form.values.bio}
                onChange={(e) => form.setValue('bio', e.target.value)}
                placeholder="A line or two"
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <RadioGroup
              label="Plan"
              variant="choice"
              value={form.values.plan}
              onChange={(v) => form.setValue('plan', v)}
              options={[
                { value: 'solo', label: 'Solo', description: 'Just you' },
                { value: 'team', label: 'Team', description: 'Up to ten people' },
              ]}
            />
          </div>
          <Field label="Daily brief" help="A short summary each morning" orientation="horizontal">
            <Toggle label="Daily brief" checked={form.values.digest} onChange={(v) => form.setValue('digest', v)} />
          </Field>
          <Field label="API key" help="Kept on this device">
            <SecretField placeholder="Paste your API key" />
          </Field>
          <Field label="New passphrase">
            <PassphraseField mode="new" label="New passphrase" onStrength={(s) => setStrong(s.ok)} />
          </Field>
          <FileDrop
            accept="image/*,.pdf"
            multiple
            onFiles={(f) => setFiles(f.map((x) => x.name))}
            title="Drop files here"
            hint="Images or PDF"
          />
        </div>
        {files.length > 0 && <p role="status">Chosen: {files.join(', ')}</p>}
        <Field label="" error={form.errors.terms}>
          <Checkbox
            label="I accept the terms"
            checked={form.values.terms}
            onChange={(c) => form.setValue('terms', c)}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={form.submitting}>
            {form.submitting ? 'Saving' : 'Save profile'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              form.reset();
              setSaved('');
            }}
          >
            Reset
          </Button>
          <span data-pg="passphrase-state" className="text-[12.5px] text-ink-3">
            {strong ? 'Passphrase is strong enough' : 'Passphrase not set'}
          </span>
          {saved && (
            <p role="status" data-pg="saved" className="text-[13px] text-ink-2">
              {saved}
            </p>
          )}
        </div>
      </form>
    </main>
  );
}
