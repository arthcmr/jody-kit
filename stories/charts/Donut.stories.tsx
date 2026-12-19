import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Donut } from 'jody-kit/charts';
import { slices } from './_data';

const meta = {
  title: 'Charts/Donut',
  component: Donut,
  args: { label: 'Traffic by source', title: 'Traffic by source', data: slices(5) },
  decorators: [
    (S) => (
      <div className="w-[568px]">
        <S />
      </div>
    ),
  ],
} satisfies Meta<typeof Donut>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Money: Story = { args: { unit: 'money', centerLabel: 'Revenue' } };
export const SixSlices: Story = { args: { data: slices(6) } };
export const Patterns: Story = { args: { patterns: true, data: slices(6) } };
export const SingleSlice: Story = { args: { data: [{ label: 'All', value: 10 }] } };
export const Empty: Story = { args: { data: [] } };
export const Loading: Story = { args: { loading: true } };
export const Dark: Story = { args: { data: slices(6) }, globals: { theme: 'dark' } };
export const DarkPatterns: Story = { args: { data: slices(6), patterns: true }, globals: { theme: 'dark' } };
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
export const WithTable: Story = { args: { showTable: true } };
export const KeyboardSlices: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.tab();
    await expect(c.getByRole('group', { name: /Traffic by source/ })).toHaveFocus();
    const first = canvasElement.querySelector('[data-jk-part="center-label"]')!.textContent;
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-jk-part="center-label"]')!.textContent).not.toBe(first),
    );
    await userEvent.click(c.getAllByRole('button')[0]!);
    await expect(canvasElement.querySelectorAll('[data-jk-part="slice"]')).toHaveLength(4);
  },
};
