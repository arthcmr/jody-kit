import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { FilterBar, useFilters, type FilterBarProps } from 'jody-kit/filters';
import { PROJECTS, SCHEMA, TODAY, type Project } from './_data';

function Demo(
  props: Partial<FilterBarProps<Project>> & { initial?: Parameters<typeof useFilters<Project>>[0]['defaultValue'] },
) {
  const { initial, ...rest } = props;
  const f = useFilters<Project>({ schema: SCHEMA, defaultValue: initial });
  const rows = f.apply(PROJECTS);
  const counts = Object.fromEntries((SCHEMA.facets ?? []).map((d) => [d.id, f.counts(PROJECTS, d.id)]));
  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        schema={SCHEMA}
        state={f.state}
        onChange={f.set}
        counts={counts}
        resultCount={rows.length}
        today={TODAY}
        searchDelay={0}
        {...rest}
      />
      <ul aria-label="Projects" className="flex flex-col gap-1 text-[13px] text-ink-2">
        {rows.map((p) => (
          <li key={p.id} className="flex justify-between gap-3 rounded-lg bg-panel2 px-3 py-1.5">
            <span className="truncate">{p.name}</span>
            <span className="shrink-0 tabular-nums text-mute">
              {p.status} · ${p.budget.toLocaleString('en-US')} · {p.due}
            </span>
          </li>
        ))}
        {rows.length === 0 && <li className="px-3 py-6 text-center text-mute">No projects match these filters.</li>}
      </ul>
    </div>
  );
}

const page = (Story: () => ReactElement) => (
  <div className="max-w-[980px] rounded-xl bg-paper p-4">
    <Story />
  </div>
);
const meta = { title: 'Filters/FilterBar', decorators: [page], parameters: { layout: 'padded' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Inline layout: search, sort, status and owner chips with counts, budget slider, due date presets. */
export const Desktop: Story = {
  render: () => <Demo layout="inline" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const total = PROJECTS.length;
    await expect(c.getByText(`${total} results`)).toBeInTheDocument();
    const status = within(c.getByRole('group', { name: 'Status' }));
    await userEvent.click(status.getByRole('button', { name: /Active/ }));
    await expect(status.getByRole('button', { name: /Active/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(c.queryByText(`${total} results`)).toBeNull();
    await userEvent.type(c.getByRole('searchbox', { name: 'Search' }), 'zzzz-no-match');
    await waitFor(() => expect(c.getByText('No projects match these filters.')).toBeInTheDocument());
    await userEvent.click(c.getByRole('button', { name: 'Clear all' }));
    await expect(c.getByText(`${total} results`)).toBeInTheDocument();
    await expect(status.getByRole('button', { name: /Active/ })).toHaveAttribute('aria-pressed', 'false');
  },
};

/** A due date preset and a budget range narrow the list; the summary of what is active is the clear-all button. */
export const WithActiveFilters: Story = {
  render: () => (
    <Demo
      layout="inline"
      initial={{
        facets: { status: ['active', 'review'] },
        ranges: { budget: [1000, 4000] },
        dates: { due: { preset: '30d', start: '2025-12-17', end: TODAY } },
        sort: { key: 'budget', dir: 'desc' },
      }}
    />
  ),
};

/** A custom date range reveals the two date fields. */
export const CustomDates: Story = {
  render: () => <Demo layout="inline" initial={{ dates: { due: { preset: 'custom', start: null, end: null } } }} />,
};

/** The phone layout forced on, whatever the viewport. */
export const Sheet: Story = {
  render: () => <Demo layout="sheet" initial={{ facets: { status: ['active'] } }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.queryByRole('group', { name: 'Status' })).toBeNull();
    await userEvent.click(c.getByRole('button', { name: /Filters/ }));
    const dialog = within(await within(document.body).findByRole('dialog', { name: 'Filters' }));
    await userEvent.click(dialog.getByRole('button', { name: /Review/ }));
    await userEvent.click(dialog.getByRole('button', { name: /^Show \d+ results$/ }));
    await expect(c.getByRole('button', { name: 'Remove Review' })).toBeInTheDocument();
  },
};

/** Phone viewport with `layout="auto"`: collapses to the sheet by itself. */
export const Phone: Story = {
  render: () => <Demo initial={{ facets: { status: ['active'] }, ranges: { budget: [1000, 4000] } }} />,
  globals: { viewport: { value: 'phone' } },
};

/** Tablet width: rows wrap and nothing collapses. */
export const Tablet: Story = {
  render: () => <Demo />,
  globals: { viewport: { value: 'tablet' } },
};
