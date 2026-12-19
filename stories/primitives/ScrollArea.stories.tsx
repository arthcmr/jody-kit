import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { ScrollArea } from 'jody-kit/primitives';

const Lines = ({ n = 30 }: { n?: number }) => (
  <ul className="m-0 list-none p-3 text-[13.5px]">
    {Array.from({ length: n }, (_, i) => (
      <li key={i} className="py-1.5">
        Item {i + 1}: something worth scrolling to
      </li>
    ))}
  </ul>
);

const meta = {
  title: 'Primitives/ScrollArea',
  component: ScrollArea,
  args: { label: 'Items', children: <Lines /> },
  argTypes: {
    scrollbar: { control: 'inline-radio', options: ['thin', 'none'] },
    axis: { control: 'inline-radio', options: ['y', 'x', 'both'] },
    fade: { control: 'select', options: [false, true, 'top', 'bottom', 'both'] },
  },
  decorators: [
    (S) => (
      <div className="h-56 w-72 overflow-hidden rounded-2xl border border-[color:var(--pline)] bg-[color:var(--panel)]">
        <S className="h-full" />
      </div>
    ),
  ],
  parameters: {
    docs: { description: { component: 'Thin scrollbar, optional edge fade (`--fade-h`), `no-scrollbar` variant.' } },
  },
} satisfies Meta<typeof ScrollArea>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Thin: Story = { args: { className: 'h-full' } };
export const FadeBottom: Story = { args: { fade: true, className: 'h-full' } };
export const FadeBoth: Story = {
  args: { fade: 'both', className: 'h-full' },
  play: async ({ canvasElement }) => {
    const s = within(canvasElement).getByRole('region', { name: 'Items' });
    await waitFor(() => expect(s).toHaveAttribute('data-more-bottom'));
    s.scrollTop = 120;
    s.dispatchEvent(new Event('scroll'));
    await waitFor(() => expect(s).toHaveAttribute('data-more-top'));
  },
};
export const NoScrollbar: Story = { args: { scrollbar: 'none', className: 'h-full' } };
export const Horizontal: Story = {
  args: {
    axis: 'x',
    className: 'h-full',
    children: (
      <div className="flex h-full w-[900px] items-center gap-3 p-3">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="rounded-full bg-[color:var(--panel2)] px-3 py-1 text-sm">
            Tab {i + 1}
          </span>
        ))}
      </div>
    ),
  },
};
