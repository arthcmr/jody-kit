import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { EdgesLayer, SelectionBar, type Item } from 'jody-kit/board';
import { EdgeLayer } from 'jody-kit/items';
import { boardOf, center, drag, hover, itemOf } from '../board/play';
import { ChromeBoard, cardItem, edge, sticky } from './shared';

const meta: Meta = {
  title: 'Board chrome/Edges',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const items = (): Item[] => [
  cardItem('a', 0, 40, 'Research'),
  cardItem('b', 420, 0, 'Plan'),
  sticky('s', 100, 280, 'Try the shorter onboarding on Monday', 'butter'),
  sticky('t', 560, 300, 'Collect feedback', 'pink'),
  edge('e1', { from: 'a', to: 'b' }),
  edge('e2', { from: 's', fs: 'e', fa: 0.5, to: 't', ts: 'w' }),
  edge('e3', { from: 't', fs: 's', fa: 0.5, tx: 700, ty: 640 }),
];

/**
 * Lines between cards and arrows pulled from a side, drawn under the cards with the media unit's EdgeLayer. They follow
 * a drag live (the board writes nothing until release, the layer reads the previewed boxes). Hover a sticky's side and
 * pull the blue dot to another card for a new arrow.
 */
export const Default: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with connectors">
      <EdgesLayer render={(p) => <EdgeLayer {...p} />} />
      <SelectionBar />
    </ChromeBoard>
  ),
  play: async ({ canvasElement, step }) => {
    const root = boardOf(canvasElement);
    await step('drawn under the cards', async () => {
      await waitFor(() => expect(root.querySelectorAll('.jk-edge').length).toBe(3));
      const world = root.querySelector('[data-jk-part="world"]')!;
      await expect(world.firstElementChild?.getAttribute('data-jk')).toBe('edges-host');
    });
    await step('the line follows a drag, mid-gesture', async () => {
      const line = () => root.querySelector('.jk-edge[data-kind="line"] .jk-edge-line')!.getAttribute('d');
      const d0 = line();
      const c = center(itemOf(root, 'b'));
      let live = false;
      await drag(root, c, { x: c.x + 40, y: c.y + 160 }, 'mouse', 8, () => {
        if (line() !== d0) live = true;
      });
      await expect(live).toBe(true);
      await expect(line()).not.toBe(d0);
    });
    await step('pull an arrow from a sticky port to a card', async () => {
      const before = root.querySelectorAll('.jk-edge').length;
      const r = itemOf(root, 's').getBoundingClientRect();
      // a third of the way down: the middle of that side already has an arrow, whose line takes the pointer
      const side = { x: r.right + 4, y: r.top + r.height * 0.3 };
      await hover(root, side);
      await waitFor(() => expect(root.querySelector('[data-port]')).not.toBeNull());
      const dot = center(root.querySelector('[data-port] .jk-port-dot')!);
      const target = center(itemOf(root, 'a'));
      const t = document.elementFromPoint(dot.x, dot.y)!;
      const init = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true };
      t.dispatchEvent(new PointerEvent('pointerdown', { ...init, clientX: dot.x, clientY: dot.y, buttons: 1 }));
      for (let i = 1; i <= 6; i++) {
        window.dispatchEvent(
          new PointerEvent('pointermove', {
            ...init,
            clientX: dot.x + ((target.x - dot.x) * i) / 6,
            clientY: dot.y + ((target.y - dot.y) * i) / 6,
            buttons: 1,
          }),
        );
        await new Promise((res) => requestAnimationFrame(res));
      }
      await waitFor(() => expect(root.querySelector('[data-jk-part="pull"]')).not.toBeNull());
      window.dispatchEvent(new PointerEvent('pointerup', { ...init, clientX: target.x, clientY: target.y }));
      await waitFor(() => expect(root.querySelectorAll('.jk-edge').length).toBe(before + 1));
    });
  },
};

/** The layer's own plain drawing (no EdgeLayer passed). */
export const Plain: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with plain connectors">
      <EdgesLayer />
    </ChromeBoard>
  ),
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    await waitFor(() => expect(root.querySelectorAll('[data-jk="edges"] .jk-edge').length).toBe(3));
  },
};
