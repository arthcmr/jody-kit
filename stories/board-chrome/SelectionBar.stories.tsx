import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { BoardContextMenu, SelectionBar, type Item, type ItemApi } from 'jody-kit/board';
import { StickyBar, stickyBarFor, type StickyItem } from 'jody-kit/items';
import { boardOf, center, drag, itemOf, tap } from '../board/play';
import { ChromeBoard, cardItem, factsOf, frame, sticky } from './shared';

const meta: Meta = {
  title: 'Board chrome/Selection bar',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const items = (): Item[] => [
  cardItem('a', 0, 120, 'Research'),
  cardItem('b', 300, 120, 'Plan'),
  sticky('s', 640, 100, 'Pricing page needs a clearer headline', 'butter'),
  sticky('t', 900, 100, 'Follow up on the venue quote', 'sky'),
];

/** Shift-click: adds to the selection. */
async function shiftTap(p: { x: number; y: number }) {
  const t = document.elementFromPoint(p.x, p.y)!;
  const init = {
    bubbles: true,
    cancelable: true,
    clientX: p.x,
    clientY: p.y,
    shiftKey: true,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
  };
  t.dispatchEvent(new PointerEvent('pointerdown', { ...init, buttons: 1 }));
  await frame();
  t.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }));
  await frame();
}

const barOf = (canvas: HTMLElement) => canvas.querySelector<HTMLElement>('[data-jk="selection-bar"]');

/**
 * Select something: the bar shows the controls its capabilities allow (colour for notes, link and unlink, fold, dock,
 * lock, more, delete). It follows pans and zooms, stays on screen and steps aside while you drag.
 */
export const Default: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with a selection bar">
      <SelectionBar />
      <BoardContextMenu />
    </ChromeBoard>
  ),
  play: async ({ canvasElement, step }) => {
    const root = boardOf(canvasElement);
    const canvas = canvasElement as HTMLElement;
    await step('one card: the bar sits above it', async () => {
      await tap(root, center(itemOf(root, 'a')));
      await waitFor(() => expect(barOf(canvas)).not.toBeNull());
      const bar = barOf(canvas)!;
      await expect(bar.getBoundingClientRect().bottom).toBeLessThan(itemOf(root, 'a').getBoundingClientRect().top);
      await userEvent.click(within(bar).getByRole('button', { name: 'Lock' }));
      await waitFor(() => expect(factsOf(canvas, 'a')[0]).toBe('locked'));
      await userEvent.click(within(barOf(canvas)!).getByRole('button', { name: 'Unlock' }));
      await waitFor(() => expect(factsOf(canvas, 'a')[0]).toBe(''));
    });
    await step('two cards: link them from the bar, then unlink', async () => {
      const r = root.getBoundingClientRect();
      await drag(root, { x: r.left + 10, y: r.top + 100 }, { x: r.left + 600, y: r.top + 360 });
      await waitFor(() => expect(within(barOf(canvas)!).getByText('2 selected')).toBeVisible());
      await userEvent.click(within(barOf(canvas)!).getByRole('button', { name: 'Link' }));
      await waitFor(() => expect(factsOf(canvas, 'a')[2]).toBe('glued'));
      await userEvent.click(within(barOf(canvas)!).getByRole('button', { name: 'Unlink' }));
      await waitFor(() => expect(factsOf(canvas, 'a')[2]).toBe(''));
    });
    await step('two notes: one colour for both', async () => {
      await tap(root, center(itemOf(root, 's')));
      await shiftTap(center(itemOf(root, 't')));
      await waitFor(() => expect(within(barOf(canvas)!).getByText('2 selected')).toBeVisible());
      await userEvent.click(within(barOf(canvas)!).getByRole('radio', { name: 'Green' }));
      await waitFor(() => expect(factsOf(canvas, 's')[1]).toBe('mint'));
      await expect(factsOf(canvas, 't')[1]).toBe('mint');
    });
    await step('More opens the rest; the bar hides during a drag', async () => {
      await tap(root, center(itemOf(root, 'b')));
      await userEvent.click(within(barOf(canvas)!).getByRole('button', { name: 'More actions' }));
      await waitFor(() => expect(within(canvas).getByRole('menu', { name: 'More actions' })).toBeVisible());
      await userEvent.keyboard('{Escape}');
      const c = center(itemOf(root, 'b'));
      let hidden = false;
      await drag(root, c, { x: c.x + 40, y: c.y + 120 }, 'mouse', 6, () => {
        if (!barOf(canvas)) hidden = true;
      });
      await expect(hidden).toBe(true);
      await waitFor(() => expect(barOf(canvas)).not.toBeNull());
      await frame();
      await userEvent.click(within(barOf(canvas)!).getByRole('button', { name: 'Delete' }));
      await waitFor(() => expect(itemOf(root, 'b')).toBeNull());
    });
  },
};

/** Several cards selected, for screenshots. */
export const Several: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with several selected" onReady={(rt) => rt.select(['a', 'b'])}>
      <SelectionBar />
    </ChromeBoard>
  ),
};

/** A note selected: the colour swatches lead, the chevron opens all ten. */
export const Note: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with a note selected" onReady={(rt) => rt.select(['s'])}>
      <SelectionBar />
    </ChromeBoard>
  ),
};

/** Near the top edge: the bar goes below the selection so it stays on screen. */
export const NearTheEdge: Story = {
  render: () => (
    <ChromeBoard
      items={items}
      camera={{ x: 40, y: -110, z: 1 }}
      label="Board with the selection at the top"
      onReady={(rt) => rt.select(['a'])}
    >
      <SelectionBar />
    </ChromeBoard>
  ),
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const canvas = canvasElement as HTMLElement;
    await waitFor(() => expect(barOf(canvas)?.dataset.side).toBe('below'));
    await expect(barOf(canvas)!.getBoundingClientRect().top).toBeGreaterThan(
      itemOf(root, 'a').getBoundingClientRect().bottom,
    );
  },
};

/**
 * Stickies get the notes unit's StickyBar through its adapter (`stickyBarFor(api)`); everything else keeps the
 * generated bar. The bar layer only positions it.
 */
export const WithStickyBar: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with the sticky bar" onReady={(rt) => rt.select(['s'])}>
      <SelectionBar
        render={({ api }) =>
          api && api.item.type === 'sticky' ? (
            <StickyBar {...stickyBarFor(api as unknown as ItemApi<StickyItem>)} />
          ) : undefined
        }
      />
    </ChromeBoard>
  ),
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const canvas = canvasElement as HTMLElement;
    await waitFor(() => expect(barOf(canvas)?.hasAttribute('data-custom')).toBe(true));
    const bar = barOf(canvas)!;
    await expect(bar.querySelector('[data-jk="sticky-bar"]')).not.toBeNull();
    await userEvent.click(within(bar).getByRole('button', { name: 'Bold' }));
    await waitFor(() =>
      expect(within(barOf(canvas)!).getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true'),
    );
    // a card still gets the generated bar
    await tap(root, center(itemOf(root, 'a')));
    await waitFor(() => expect(barOf(canvas)?.hasAttribute('data-custom')).toBe(false));
  },
};
