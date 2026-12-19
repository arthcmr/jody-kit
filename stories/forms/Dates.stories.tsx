import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { DateField, DateRange, Field, MonthGrid, TimeField, type DateRangeValue } from 'jody-kit/forms';
import { useState } from 'react';

const TODAY = '2026-12-18';
const paper = (Story: () => ReactElement) => (
  <div className="rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = {
  title: 'Forms/Dates',
  decorators: [paper],
  component: DateField,
  parameters: { layout: 'centered' },
} satisfies Meta<typeof DateField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Fields: Story = {
  render: () => (
    <div className="flex w-72 flex-col gap-4">
      <Field label="Due date" help="Type 12/18/2026 or pick">
        <DateField defaultValue="2026-12-18" today={TODAY} />
      </Field>
      <Field label="Empty">
        <DateField today={TODAY} />
      </Field>
      <Field label="Invalid" error="Pick a weekday">
        <DateField defaultValue="2026-12-19" today={TODAY} />
      </Field>
      <Field label="Disabled" disabled>
        <DateField defaultValue="2026-12-18" />
      </Field>
      <Field label="German, week from Monday">
        <DateField locale="de-DE" weekStartsOn={1} defaultValue="2026-12-18" today={TODAY} />
      </Field>
      <Field label="Time">
        <TimeField defaultValue="09:30" />
      </Field>
    </div>
  ),
};

export const Grid: Story = {
  render: function Render() {
    const [v, setV] = useState<string | null>('2026-12-18');
    return (
      <div className="rounded-2xl border border-pline bg-panel p-3">
        <MonthGrid value={v} onSelect={setV} today={TODAY} min="2026-12-03" max="2027-01-20" />
      </div>
    );
  },
};

export const DateFieldOpen: Story = {
  render: () => (
    <div className="h-[380px] w-72">
      <Field label="Due date">
        <DateField defaultValue="2026-12-18" today={TODAY} locale="en-US" />
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Open calendar' }));
    await screen.findByRole('dialog');
  },
};

export const DateFieldKeyboard: Story = {
  render: () => (
    <div className="h-[380px] w-72">
      <Field label="Due date">
        <DateField defaultValue="2026-12-18" today={TODAY} locale="en-US" />
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const i = within(canvasElement).getByRole('textbox', { name: 'Due date' });
    i.focus();
    await userEvent.keyboard('{ArrowDown}');
    const d = await screen.findByRole('dialog');
    await waitFor(() => expect(within(d).getByRole('button', { name: /December 18, 2026/ })).toHaveFocus());
    await userEvent.keyboard('{ArrowRight}{ArrowDown}');
    await expect(within(d).getByRole('button', { name: /December 26, 2026/ })).toHaveFocus();
    await userEvent.keyboard('{PageDown}');
    await expect(within(d).getByRole('grid')).toHaveAccessibleName('January 2027');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(i).toHaveValue('01/26/2027');
  },
};

export const RangeOpen: Story = {
  render: function Render() {
    const [v, setV] = useState<DateRangeValue>({ start: '2026-12-20', end: '2027-01-03' });
    return (
      <div className="h-[380px] w-[520px]">
        <Field label="Trip">
          <DateRange value={v} onChange={setV} today={TODAY} locale="en-US" />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Open calendar' }));
    await screen.findByRole('dialog');
  },
};

export const TimeOpen: Story = {
  render: () => (
    <div className="h-[340px] w-56">
      <Field label="Start">
        <TimeField defaultValue="09:30" locale="en-US" />
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Choose a time' }));
    await screen.findByRole('listbox');
  },
};
