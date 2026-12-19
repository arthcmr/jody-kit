import { useState, type ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import {
  DateRangePicker,
  DebouncedSearchField,
  FilterChips,
  RangeSlider,
  SortMenu,
  type DateFilterValue,
  type SortValue,
} from 'jody-kit/filters';
import { TODAY } from './_data';

const paper = (Story: () => ReactElement) => (
  <div className="max-w-xl rounded-xl bg-paper p-4">
    <Story />
  </div>
);

const meta = { title: 'Filters/Controls', decorators: [paper] } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const KINDS = [
  { value: 'all-mail', label: 'Email', count: 12 },
  { value: 'calendar', label: 'Calendar', count: 4 },
  { value: 'tasks', label: 'Tasks', count: 0 },
  { value: 'notes', label: 'Notes', count: 7 },
];

function ChipsDemo() {
  const [multi, setMulti] = useState<string[]>(['calendar']);
  const [one, setOne] = useState<string[]>([]);
  return (
    <div className="flex flex-col gap-5">
      <FilterChips label="Sources" options={KINDS} value={multi} onChange={setMulti} />
      <FilterChips label="Show" options={KINDS} multiple={false} value={one} onChange={setOne} size={28} disableEmpty />
    </div>
  );
}

/** Multi select with counts and a clear button; single select with an All chip, compact size and empty options disabled. */
export const Chips: Story = {
  render: () => <ChipsDemo />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const sources = within(c.getByRole('group', { name: 'Sources' }));
    await userEvent.click(sources.getByRole('button', { name: /Email/ }));
    await expect(sources.getByRole('button', { name: /Email/ })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(sources.getByRole('button', { name: 'Clear' }));
    await expect(sources.getByRole('button', { name: /Email/ })).toHaveAttribute('aria-pressed', 'false');
    await expect(sources.queryByRole('button', { name: 'Clear' })).toBeNull();
    const show = within(c.getByRole('group', { name: 'Show' }));
    await expect(show.getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(show.getByRole('button', { name: /Tasks/ })).toBeDisabled();
    await userEvent.click(show.getByRole('button', { name: /Notes/ }));
    await expect(show.getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'false');
  },
};

function SearchDemo({ onCommit }: { onCommit: (v: string) => void }) {
  const [q, setQ] = useState('');
  return (
    <div className="flex flex-col gap-3">
      <DebouncedSearchField
        label="Search projects"
        value={q}
        delay={300}
        onChange={(v) => {
          setQ(v);
          onCommit(v);
        }}
      />
      <p className="text-[13px] text-mute">
        Committed: <output data-testid="committed">{q || 'nothing yet'}</output>
      </p>
    </div>
  );
}

/** Typing commits after a 300 ms pause; the clear button and Escape commit at once. */
export const Search: Story = {
  args: {},
  render: () => <SearchDemo onCommit={fn()} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const box = c.getByRole('searchbox', { name: 'Search projects' });
    await userEvent.type(box, 'launch', { delay: 20 });
    await expect(c.getByTestId('committed')).toHaveTextContent('nothing yet');
    await waitFor(() => expect(c.getByTestId('committed')).toHaveTextContent('launch'), { timeout: 2000 });
    await userEvent.click(c.getByRole('button', { name: 'Clear search' }));
    await expect(c.getByTestId('committed')).toHaveTextContent('nothing yet');
    await expect(box).toHaveValue('');
  },
};

function SortDemo() {
  const [v, setV] = useState<SortValue | null>(null);
  return (
    <div className="flex items-center gap-3">
      <SortMenu
        options={[
          { id: 'name', label: 'Name' },
          { id: 'budget', label: 'Budget', defaultDir: 'desc' },
          { id: 'due', label: 'Due date' },
        ]}
        value={v}
        onChange={setV}
      />
      <output data-testid="sort" className="text-[13px] text-mute">
        {v ? `${v.key} ${v.dir}` : 'default order'}
      </output>
    </div>
  );
}

/** Radio rows for the key, a direction pair, and a way back to the default order. */
export const Sort: Story = {
  render: () => <SortDemo />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /Sort/ }));
    const menu = within(await within(document.body).findByRole('menu'));
    await userEvent.click(menu.getByRole('menuitemradio', { name: 'Budget' }));
    await expect(c.getByTestId('sort')).toHaveTextContent('budget desc');
    await userEvent.click(c.getByRole('button', { name: /Sort: Budget/ }));
    const again = within(await within(document.body).findByRole('menu'));
    await userEvent.click(again.getByRole('menuitemradio', { name: 'Ascending' }));
    await expect(c.getByTestId('sort')).toHaveTextContent('budget asc');
  },
};

function DatesDemo() {
  const [v, setV] = useState<DateFilterValue | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <DateRangePicker label="Due" today={TODAY} value={v} onChange={setV} />
      <output data-testid="range" className="text-[13px] tabular-nums text-mute">
        {v ? `${v.preset}: ${v.start ?? 'open'} to ${v.end ?? 'open'}` : 'no filter'}
      </output>
    </div>
  );
}

/** Today, 7 days and 30 days end on today and include it. Custom reveals the date fields. A second click clears. */
export const Dates: Story = {
  render: () => <DatesDemo />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: '7 days' }));
    await expect(c.getByTestId('range')).toHaveTextContent(/^7d: \d{4}-\d{2}-\d{2} to /);
    await userEvent.click(c.getByRole('button', { name: '7 days' }));
    await expect(c.getByTestId('range')).toHaveTextContent('no filter');
    await userEvent.click(c.getByRole('button', { name: 'Custom' }));
    await expect(c.getByLabelText('Start date')).toBeInTheDocument();
    await userEvent.type(c.getByLabelText('Start date'), '2026-01-05');
    await userEvent.tab();
  },
};

function SlidersDemo() {
  const [one, setOne] = useState(40);
  const [two, setTwo] = useState<[number, number]>([1000, 4000]);
  const money = (n: number) => `$${n.toLocaleString('en-US')}`;
  return (
    <div className="flex max-w-sm flex-col gap-6">
      <RangeSlider label="Minimum score" min={0} max={100} value={one} onChange={setOne} format={(n) => `${n}%`} />
      <RangeSlider dual label="Budget" min={0} max={6000} step={100} value={two} onChange={setTwo} format={money} />
      <RangeSlider dual label="Disabled" min={0} max={10} defaultValue={[2, 8]} disabled />
    </div>
  );
}

/** Single and dual thumb. Arrows step, PageUp and PageDown move a tenth of the span, Home and End jump to the ends. */
export const Sliders: Story = {
  render: () => <SlidersDemo />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const score = c.getByRole('slider', { name: 'Minimum score' });
    score.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect(score).toHaveValue('42');
    const hi = c.getByRole('slider', { name: 'Budget maximum' });
    hi.focus();
    await userEvent.keyboard('{End}');
    await expect(c.getByText('$1,000 to $6,000')).toBeInTheDocument();
    await userEvent.keyboard('{Home}');
    await expect(hi).toHaveValue('1000');
  },
};
