import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo } from 'react';
import { expect, waitFor } from 'storybook/test';
import { Board, type Item } from 'jody-kit/board';
import { HandlesOverlay } from 'jody-kit/board/handles';
import { TOOL_TYPES, WIDGETS, cardItem, storeOf } from './widgets';
import { boardOf, center, drag, hover, itemOf, key, tap, xyOf } from './play';

const meta: Meta = {
  title: 'Board/Board with handles',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const items = (): Item[] => [
  cardItem('a', 0, 20, 'One'),
  cardItem('b', 360, 20, 'Two'),
  cardItem('c', 0, 260, 'Dock me'),
];

function Demo() {
  const store = useMemo(() => storeOf(items()), []);
  return (
    <Board
      store={store}
      widgets={WIDGETS}
      toolTypes={TOOL_TYPES}
      defaultCamera={{ x: 40, y: 40, z: 1 }}
      aria-label="Board with handles"
      className="h-[560px] w-full bg-[var(--canvas)]"
      overlay={<HandlesOverlay />}
    />
  );
}

const part = (root: Element, name: string) => root.querySelector(`[data-jk-part="${name}"]`);
const drawn = (root: Element, name: string) => {
  const p = part(root, name);
  return !!p && !!p.getAttribute('d');
};

/** The real <Board> with <HandlesOverlay /> in its `overlay` slot: hover, select, resize, link, group drag, unlink, dock. */
export const Default: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement, step }) => {
    const root = boardOf(canvasElement);
    await waitFor(() => expect(root.querySelector('[data-jk="handles"]')).not.toBeNull());

    await step('the board yields its own fallbacks to the overlay', async () => {
      await tap(root, center(itemOf(root, 'a')));
      await expect(itemOf(root, 'a').style.outline).not.toContain('solid');
    });

    await step('hover an edge: the overlay draws the edge handle', async () => {
      const r = itemOf(root, 'a').getBoundingClientRect();
      await hover(root, { x: r.right + 4, y: r.top + r.height / 2 });
      await waitFor(() => expect(drawn(root, 'line')).toBe(true));
    });

    await step('select: the selected ring', async () => {
      await tap(root, center(itemOf(root, 'b')));
      await waitFor(() => expect(root.querySelector('[data-jk-part="ring"]')).not.toBeNull());
    });

    await step('resize from a corner', async () => {
      const el = itemOf(root, 'b');
      const r = el.getBoundingClientRect();
      await drag(root, { x: r.right + 2, y: r.bottom + 2 }, { x: r.right + 62, y: r.bottom + 42 });
      await waitFor(() => expect(itemOf(root, 'b').style.width).toBe('300px'));
      await expect(itemOf(root, 'b').style.height).toBe('180px');
    });

    await step('link: drag Two against One, the join preview shows, release links them', async () => {
      const a = itemOf(root, 'a').getBoundingClientRect();
      const b = itemOf(root, 'b').getBoundingClientRect();
      const from = center(itemOf(root, 'b'));
      // push past the safe gap into One: the join preview takes over
      const to = { x: from.x - (b.left - a.right) - 30, y: from.y };
      let sawJoin = false;
      await drag(root, from, to, 'mouse', 12, () => {
        if (part(root, 'join-slot') || part(root, 'join-pill') || part(root, 'join-seam')) sawJoin = true;
      });
      await expect(sawJoin).toBe(true);
    });

    await step('group drag: dragging One carries Two', async () => {
      const before = xyOf(itemOf(root, 'b'));
      const c = center(itemOf(root, 'a'));
      await drag(root, c, { x: c.x, y: c.y + 30 });
      await waitFor(() => expect(xyOf(itemOf(root, 'b')).y).toBeGreaterThan(before.y));
    });

    await step('unlink (Shift+Cmd+G): One moves alone', async () => {
      await tap(root, center(itemOf(root, 'a')));
      await key(root, 'g', 'KeyG', { metaKey: true, shiftKey: true });
      // clear the selection (both cards are still selected), then drag One alone
      const rr = root.getBoundingClientRect();
      await tap(root, { x: rr.right - 40, y: rr.bottom - 40 });
      const before = xyOf(itemOf(root, 'b'));
      const c = center(itemOf(root, 'a'));
      await drag(root, c, { x: c.x, y: c.y - 20 });
      await expect(xyOf(itemOf(root, 'b'))).toEqual(before);
    });

    await step('dock: drag Dock me to the right edge', async () => {
      const r = root.getBoundingClientRect();
      const c = center(itemOf(root, 'c'));
      let sawSlot = false;
      await drag(root, c, { x: r.right - 12, y: r.top + r.height / 2 }, 'mouse', 12, () => {
        if (part(root, 'dock-slot')) sawSlot = true;
      });
      await expect(sawSlot).toBe(true);
      await waitFor(() => expect(itemOf(root, 'c')).toBeNull());
    });
  },
};
