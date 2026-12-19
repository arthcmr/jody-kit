import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { KpiTile } from 'jody-kit/charts';
import { DeltaChip } from 'jody-kit/widgets';
import { lineData } from './_data';

const spark = lineData(1, 12).series[0]!.values as number[];

const meta = {
  title: 'Charts/KpiTile',
  component: KpiTile,
  args: { label: 'Revenue, last month', value: 48200, unit: 'money', previous: 43000, period: 'month', spark },
  decorators: [
    (S) => (
      <div className="flex w-72">
        <S />
      </div>
    ),
  ],
} satisfies Meta<typeof KpiTile>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('12.1% vs previous month')).toBeInTheDocument();
  },
};
export const Down: Story = { args: { value: 38000, previous: 43000 } };
export const Percent: Story = { args: { label: 'Win rate', value: 34, previous: 30, unit: 'percent', period: 'week' } };
export const Note: Story = {
  args: {
    label: 'Open proposals',
    value: 7,
    unit: 'count',
    previous: undefined,
    note: 'Week of Jan 5',
    spark: undefined,
  },
};
export const NoValue: Story = { args: { value: null, previous: undefined, spark: undefined } };
export const Locale: Story = {
  args: { locale: 'de-DE', value: 1234567, unit: 'count', previous: 1000000, label: 'Sessions' },
};
export const Row: Story = {
  render: (a) => (
    <div className="flex w-[568px] gap-2">
      <KpiTile {...a} />
      <KpiTile {...a} label="Win rate" value={34} previous={30} unit="percent" />
      <KpiTile {...a} label="Rows" value={42} previous={undefined} unit="count" spark={undefined} note="of 120" />
    </div>
  ),
  decorators: [],
};
export const Narrow: Story = {
  decorators: [
    (S) => (
      <div className="flex w-[220px]">
        <S />
      </div>
    ),
  ],
};
export const Dark: Story = { globals: { theme: 'dark' } };

/** `variant="plain"` with `size="xl"` is the headline number of a data card; `delta` takes a direction-aware chip. */
export const PlainFigure: Story = {
  args: {
    variant: 'plain',
    size: 'xl',
    label: 'At the current burn',
    value: 16.5,
    display: '16.5 mo',
    previous: undefined,
    sparkWidth: 112,
    sparkHeight: 36,
    delta: <DeltaChip value={-2.4} unit="months" goodWhen="up" label="vs last month" />,
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-jk-part="value"]')).toHaveTextContent('16.5 mo');
    await expect(canvasElement.querySelector('[data-jk="delta-chip"]')).toHaveAttribute('data-tone', 'crit');
  },
};
export const PlainFigureDark: Story = { ...PlainFigure, globals: { theme: 'dark' } };
/** The three sizes of the number: `md` (the tile's 22 px), `lg` and `xl`. */
export const Sizes: Story = {
  render: (args) => (
    <div className="flex w-full flex-col gap-4">
      {(['md', 'lg', 'xl'] as const).map((size) => (
        <KpiTile key={size} {...args} size={size} label={`Size ${size}`} />
      ))}
    </div>
  ),
};
