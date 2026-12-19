import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { fx } from 'jody-kit/fixtures';
import { BriefCard, type BriefFilter, type BriefItem } from 'jody-kit/widgets';
import { ACCENT_CONTRAST_KNOWN, Cell, Sheet } from './_cardsShared';

const FILTERS: BriefFilter[] = [
  { key: 'all', label: 'All' },
  { key: 'email', label: 'Email' },
  { key: 'calendar', label: 'Calendar' },
];
/** The three rows of TestCard.jsx, with an invented sender. */
const ITEMS: BriefItem[] = [
  { id: 'a', title: 'Budget sign-off', meta: 'From Maya · Finance', kind: 'email', action: 'Approve' },
  { id: 'b', title: 'Investor update draft', meta: 'Ready for review', kind: 'email', action: 'Open' },
  { id: 'c', title: 'Thursday 1:1 clash', meta: 'Two meetings at 3pm', kind: 'calendar', action: 'Fix' },
];
/** Rows from the seeded fixtures. */
const FIXTURE_ITEMS: BriefItem[] = fx
  .briefItems(3)
  .map((b) => ({ id: b.id, title: b.title, meta: b.meta, kind: b.kind, action: b.action }));

const meta = {
  title: 'Widgets/Cards/BriefCard',
  component: BriefCard,
  args: {
    filters: FILTERS,
    items: ITEMS,
    timeLabel: 'Today · 9:41',
    cta: { label: 'Start my brief', toggledLabel: 'Brief started' },
    onAction: fn(),
    onSeeAll: fn(),
    onFilterChange: fn(),
    onFoldChange: fn(),
  },
  decorators: [
    (S) => (
      <div style={{ width: 340, height: 440 }}>
        <S />
      </div>
    ),
  ],
  parameters: { layout: 'padded', ...ACCENT_CONTRAST_KNOWN },
} satisfies Meta<typeof BriefCard>;
export default meta;
type Story = StoryObj<typeof meta>;

const at = (width: number, height = 440) => [
  (S: () => JSX.Element) => (
    <div style={{ width, height }}>
      <S />
    </div>
  ),
];

export const Default: Story = {};
export const Narrow240: Story = { decorators: at(240, 520) };
export const Wide480: Story = { decorators: at(480) };
export const Folded: Story = { args: { folded: true }, decorators: at(340, 72) };
export const FoldedNarrow: Story = { args: { folded: true }, decorators: at(260, 72) };
export const Loading: Story = { args: { loading: true } };
export const Empty: Story = { args: { items: [] } };
export const ErrorState: Story = { args: { error: 'Could not load your brief.', onRetry: fn() } };
export const WithFixtures: Story = { args: { items: FIXTURE_ITEMS } };
export const OneThing: Story = { args: { items: ITEMS.slice(0, 1) } };
export const NoCtaNoFilters: Story = { args: { filters: undefined, cta: null } };

function Grid() {
  const [folded, setFolded] = useState(true);
  return (
    <Sheet>
      {[260, 340, 420].map((w) => (
        <Cell key={w} label={`Open, ${w}px`} width={w} height={w === 260 ? 500 : 440}>
          <BriefCard
            aria-label={`Brief open ${w}px`}
            filters={FILTERS}
            items={ITEMS}
            timeLabel="Today · 9:41"
            cta={{ label: 'Start my brief' }}
            onSeeAll={() => {}}
          />
        </Cell>
      ))}
      <Cell label="Folded, 340px (toggle works)" width={340} height={72}>
        <BriefCard
          aria-label="Brief folded"
          folded={folded}
          onFoldChange={setFolded}
          filters={FILTERS}
          items={ITEMS}
          timeLabel="Today · 9:41"
          cta={{ label: 'Start my brief' }}
        />
      </Cell>
      <Cell label="Loading, 340px" width={340} height={440}>
        <BriefCard
          aria-label="Brief loading"
          loading
          filters={FILTERS}
          items={ITEMS}
          timeLabel="Today · 9:41"
          cta={{ label: 'Start my brief' }}
        />
      </Cell>
      <Cell label="Empty, 340px" width={340} height={440}>
        <BriefCard
          aria-label="Brief empty"
          items={[]}
          filters={FILTERS}
          timeLabel="Today · 9:41"
          cta={{ label: 'Start my brief' }}
        />
      </Cell>
      <Cell label="Error, 340px" width={340} height={440}>
        <BriefCard
          aria-label="Brief error"
          error="Could not load your brief."
          onRetry={() => {}}
          filters={FILTERS}
          items={ITEMS}
          timeLabel="Today · 9:41"
          cta={{ label: 'Start my brief' }}
        />
      </Cell>
    </Sheet>
  );
}
/** Every state at three widths. */
export const States: Story = { render: () => <Grid />, decorators: [], parameters: { layout: 'fullscreen' } };
export const StatesDark: Story = {
  render: () => <Grid />,
  decorators: [],
  parameters: { layout: 'fullscreen' },
  globals: { theme: 'dark' },
};

// ---- interaction tests ----

export const FilterChipsFilterRows: Story = {
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('listitem')).toHaveLength(3);
    await userEvent.click(c.getByRole('button', { name: 'Email' }));
    await expect(c.getAllByRole('listitem')).toHaveLength(2);
    await expect(c.getByRole('button', { name: 'Email' })).toHaveAttribute('aria-pressed', 'true');
    await expect(c.queryByText('Thursday 1:1 clash')).toBeNull();
    await userEvent.click(c.getByRole('button', { name: 'Calendar' }));
    await expect(c.getAllByRole('listitem')).toHaveLength(1);
    await expect(c.getByText('Thursday 1:1 clash')).toBeInTheDocument();
    await expect(args.onFilterChange).toHaveBeenLastCalledWith('calendar');
  },
};

export const ActionButtonFires: Story = {
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Approve' }));
    await expect(args.onAction).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
    await expect(c.getByRole('heading', { level: 3 })).toHaveTextContent('2 things need you');
    await expect(c.queryByRole('button', { name: 'Approve' })).toBeNull();
    await userEvent.click(c.getAllByRole('button', { name: 'Done' })[0]!);
    await expect(args.onAction).toHaveBeenCalledTimes(1);
  },
};

export const FoldToggles: Story = {
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Fold' }));
    await expect(args.onFoldChange).toHaveBeenLastCalledWith(true);
    await expect(c.getByRole('button', { name: 'Open' })).toHaveAttribute('aria-expanded', 'false');
    await expect(c.queryByRole('button', { name: 'Start my brief' })).toBeNull();
    await userEvent.click(c.getByRole('button', { name: 'Open' }));
    await expect(args.onFoldChange).toHaveBeenLastCalledWith(false);
    await expect(c.getByRole('button', { name: 'Start my brief' })).toBeInTheDocument();
  },
};

export const CtaToggles: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Start my brief' }));
    await expect(c.getByRole('button', { name: 'Brief started' })).toBeInTheDocument();
  },
};
