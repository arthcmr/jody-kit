import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { AutoChart } from 'jody-kit/charts';
import { SALES_TABLE, TRACKER_TABLE } from './_data';

const meta = {
  title: 'Charts/AutoChart',
  component: AutoChart,
  args: { table: SALES_TABLE },
  decorators: [
    (S) => (
      <div className="w-[568px]">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component: 'Profiles a table and draws what the rules pick: key numbers, a line over time, ranked bars.',
      },
    },
  },
} satisfies Meta<typeof AutoChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Sales: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: /Revenue by month/ })).toBeInTheDocument();
    await expect(canvasElement.querySelector('[data-jk="auto-chart"]')).toHaveAttribute('data-picked-by', 'rules');
  },
};
export const Tracker: Story = { args: { table: TRACKER_TABLE } };
export const WithSpec: Story = { args: { spec: { kpis: ['k1'], charts: ['c1'] } } };
export const Empty: Story = { args: { table: { title: 'Nothing', columns: [{ id: 'a', name: 'A' }], rows: [] } } };
export const Loading: Story = { args: { loading: true } };
export const Dark: Story = { globals: { theme: 'dark' } };
export const Narrow220: Story = {
  decorators: [
    (S) => (
      <div className="w-[220px]">
        <S />
      </div>
    ),
  ],
};
export const Wide800: Story = {
  decorators: [
    (S) => (
      <div className="w-[800px]">
        <S />
      </div>
    ),
  ],
};
export const German: Story = { args: { locale: 'de-DE' } };
