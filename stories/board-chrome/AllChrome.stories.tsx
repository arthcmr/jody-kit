import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { BoardContextMenu, EdgesLayer, MiniMap, SelectionBar, ZoomControls, type Item } from 'jody-kit/board';
import { EdgeLayer } from 'jody-kit/items';
import { boardOf } from '../board/play';
import { ChromeBoard, cardItem, edge, sticky } from './shared';

const meta: Meta = {
  title: 'Board chrome/All chrome',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const items = (): Item[] => [
  { id: 'sec', type: 'section', x: -40, y: -60, w: 900, h: 420, data: { title: 'This week' } },
  cardItem('a', 0, 40, 'Research'),
  cardItem('b', 320, 40, 'Plan'),
  sticky('s', 620, 20, 'Pricing page needs a clearer headline', 'butter'),
  sticky('t', 300, 420, 'Follow up on the venue quote', 'pink'),
  cardItem('far', 1300, 700, 'Later'),
  edge('e1', { from: 'a', to: 'b' }),
  edge('e2', { from: 'b', fs: 's', fa: 0.5, to: 't', ts: 'n' }),
];

/** Every chrome layer on one board: edges, selection bar, context menu, mini map, zoom controls. */
export const Default: Story = {
  render: () => (
    <ChromeBoard
      items={items}
      label="Board with all chrome"
      camera={{ x: 80, y: 120, z: 0.9 }}
      onReady={(rt) => rt.select(['b'])}
    >
      <EdgesLayer render={(p) => <EdgeLayer {...p} />} />
      <SelectionBar />
      <BoardContextMenu />
      <MiniMap autoHide={false} />
      <ZoomControls />
    </ChromeBoard>
  ),
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    await waitFor(() => expect(root.querySelector('[data-jk="selection-bar"]')).not.toBeNull());
    await expect(root.querySelector('[data-jk="minimap"]')).not.toBeNull();
    await expect(root.querySelector('[data-jk="zoom-controls"]')).not.toBeNull();
    await expect(root.querySelectorAll('.jk-edge').length).toBe(2);
  },
};

/** Without any chrome child the board is unchanged. */
export const None: Story = {
  render: () => <ChromeBoard items={items} label="Board without chrome" camera={{ x: 80, y: 120, z: 0.9 }} />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    await expect(
      root.querySelector(
        '[data-jk="selection-bar"], [data-jk="minimap"], [data-jk="zoom-controls"], [data-jk="edges-host"]',
      ),
    ).toBeNull();
  },
};
