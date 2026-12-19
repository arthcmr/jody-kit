import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { DocCard, type DocItem } from 'jody-kit/items';
import { Box } from './_mediaArt';

const doc = (data: DocItem['data']): DocItem => ({ id: 'd', type: 'doc', x: 0, y: 0, w: 360, h: 420, data });
const TEXT =
  '# Launch notes\n\nA short **working draft** for the next review.\n\n- Confirm scope\n- Share with Ada Example\n- Decide by Friday\n\n1. First pass\n2. Second pass\n\n> Keep it small and ship it.\n\n```\nnpm run build\n```';

const meta = { title: 'Items/DocCard', parameters: { layout: 'centered' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Markdown: Story = {
  render: () => (
    <Box w={360} h={420}>
      <DocCard item={doc({ title: 'Launch notes', name: 'launch.md', text: TEXT })} />
    </Box>
  ),
};
export const Skill: Story = {
  render: () => (
    <Box w={360} h={420}>
      <DocCard
        item={doc({
          kind: 'skill',
          title: 'Tidy a draft',
          desc: 'Cleans up a draft and keeps the tone plain and short.',
          text: TEXT,
          files: ['examples.md', 'style.md', 'voice.md', 'notes.md', 'extra.md'],
        })}
      />
    </Box>
  ),
};
export const Empty: Story = {
  render: () => (
    <Box w={360} h={220}>
      <DocCard item={doc({})} />
    </Box>
  ),
};
export const Small: Story = {
  render: () => (
    <Box w={260} h={160}>
      <DocCard item={doc({ title: 'Launch notes', name: 'launch.md', text: TEXT })} />
    </Box>
  ),
};

/** D-115: selected on its own, the text scrolls; otherwise the board pans over it and the card says how to get in. */
export const SelectedScrolls: Story = {
  render: () => (
    <Box w={360} h={300}>
      <DocCard item={doc({ title: 'Launch notes', name: 'launch.md', text: TEXT.repeat(4) })} selected />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-jk-part="text"]')).toHaveClass('overflow-y-auto');
  },
};
export const NotSelectedHint: Story = {
  render: () => (
    <Box w={360} h={300}>
      <DocCard item={doc({ title: 'Launch notes', name: 'launch.md', text: TEXT.repeat(4) })} />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const t = canvasElement.querySelector('[data-jk-part="text"]');
    await expect(t).toHaveClass('overflow-hidden');
    await expect(t).toHaveAttribute('title', 'Select it to scroll inside; double-click to open it big');
  },
};
