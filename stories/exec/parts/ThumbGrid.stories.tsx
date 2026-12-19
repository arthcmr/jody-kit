import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ThumbGrid } from 'jody-kit/exec';
import { reportsOf } from 'jody-kit/fixtures/exec';

const designers = reportsOf('design');
const items = [
  'Pricing page',
  'Onboarding checklist',
  'Sales deck cover',
  'Empty states',
  'Invoice email',
  'Mobile sign-in',
].map((title, i) => ({
  id: `t${i}`,
  title,
  meta: designers[i % designers.length]!.name,
  badge: i < 2 ? `${4 + i * 3} d` : undefined,
  tone: i === 1 ? ('warn' as const) : ('neutral' as const),
}));

const meta = {
  title: 'Widgets/Exec/Parts/ThumbGrid',
  component: ThumbGrid,
  args: { label: 'Awaiting approval', items },
  decorators: [
    (S) => (
      <div className="w-[380px]">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Thumbnails with a caption and an age badge. Without a `src` a tile is a neutral placeholder: the slot a host fills with real previews.',
      },
    },
  },
} satisfies Meta<typeof ThumbGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole('listitem')).toHaveLength(6);
  },
};
export const Dark: Story = { globals: { theme: 'dark' } };
export const Hero: Story = { args: { layout: 'hero' } };
/** One tile, long captions and a long badge, and no tiles. */
export const Edge: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <ThumbGrid label="One thumbnail" items={[{ id: 'one', title: 'Only one' }]} />
      <ThumbGrid
        label="Long captions"
        items={[0, 1, 2].map((i) => ({
          id: `l${i}`,
          title: 'A caption that goes on well past the width of the tile above it',
          meta: 'And a second line that is just as long as the first',
          badge: '999 d',
          tone: 'crit' as const,
        }))}
      />
      <ThumbGrid label="No thumbnails" items={[]} />
    </div>
  ),
};
