import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { BoardContextMenu, type Item } from 'jody-kit/board';
import { ContextMenu } from 'jody-kit/overlays';
import { boardOf, center, itemOf, key, tap } from '../board/play';
import { ChromeBoard, cardItem, factsOf, frame, rightClick, sticky } from './shared';

const meta: Meta = {
  title: 'Board chrome/Context menu',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const items = (): Item[] => [
  cardItem('a', 0, 20, 'Research'),
  cardItem('b', 300, 20, 'Plan'),
  sticky('s', 620, 0, 'Call the venue before noon', 'pink'),
];

const menuOf = (canvas: HTMLElement) => within(canvas).queryByRole('menu', { name: 'Context menu' });

/**
 * Right-click a card (or press Shift+F10 with it selected): the menu lists what the selection can do, from its
 * capabilities and its widget. Arrow keys move, Enter runs, Escape closes.
 */
export const Default: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with a context menu">
      <BoardContextMenu />
    </ChromeBoard>
  ),
  play: async ({ canvasElement, step }) => {
    const root = boardOf(canvasElement);
    const canvas = canvasElement as HTMLElement;
    await step('right click opens the menu with the generated entries', async () => {
      rightClick(center(itemOf(root, 'a')));
      await waitFor(() => expect(menuOf(canvas)).not.toBeNull());
      const menu = menuOf(canvas)!;
      await waitFor(() => expect(within(menu).getByText('Card')).toBeVisible());
      const rows = [...menu.querySelectorAll('[role^="menuitem"]')].map((r) => r.getAttribute('data-text'));
      await expect(rows).toEqual(
        expect.arrayContaining(['Bring to front', 'Duplicate', 'Copy', 'Lock', 'Fold', 'Delete']),
      );
    });
    await step('keyboard: arrows move, Enter runs Lock', async () => {
      const menu = menuOf(canvas)!;
      await waitFor(() => expect(menu.contains(document.activeElement)).toBe(true));
      // type-ahead jumps to Lock
      await userEvent.keyboard('lo');
      await expect(document.activeElement).toHaveTextContent('Lock');
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(menuOf(canvas)).toBeNull());
      await expect(factsOf(canvas, 'a')[0]).toBe('locked');
      await expect(document.activeElement).toBe(root);
    });
    await step('Shift+F10 opens it for the selection; Escape closes it', async () => {
      await tap(root, center(itemOf(root, 'b')));
      await key(root, 'F10', 'F10', { shiftKey: true });
      await waitFor(() => expect(menuOf(canvas)).not.toBeNull());
      await userEvent.keyboard('{ArrowDown}{ArrowDown}');
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(menuOf(canvas)).toBeNull());
    });
    await step('the sticky brings its own entries', async () => {
      rightClick(center(itemOf(root, 's')));
      await waitFor(() => expect(menuOf(canvas)).not.toBeNull());
      await waitFor(() =>
        expect(menuOf(canvas)!.querySelector('[data-jk-part="heading"]')).toHaveTextContent('Sticky'),
      );
      await expect(menuOf(canvas)!.querySelector('[data-id="sticky.done"]')).not.toBeNull();
      await frame();
      // a press elsewhere on the board closes it
      await tap(root, { x: root.getBoundingClientRect().left + 20, y: root.getBoundingClientRect().bottom - 20 });
      await waitFor(() => expect(menuOf(canvas)).toBeNull());
    });
  },
};

/** Open on a card, for screenshots. */
export const Open: Story = {
  render: () => (
    <ChromeBoard
      items={items}
      label="Board with an open context menu"
      onReady={(rt) => {
        rt.select(['a']);
        rt.openMenu?.(['a'], { x: 200, y: 120 });
      }}
    >
      <BoardContextMenu />
    </ChromeBoard>
  ),
};

/** The same generated entries drawn by the overlays ContextMenu through `render` (a portal, an action sheet on phones). */
export const WithOverlaysMenu: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with the overlays context menu">
      <BoardContextMenu
        render={({ entries, heading, client, close }) => (
          <ContextMenu
            open
            point={client}
            heading={heading}
            onOpenChange={(o) => !o && close()}
            items={entries.map((e) => ({
              id: e.id,
              label: e.label,
              kbd: e.shortcut,
              danger: e.danger,
              onSelect: () => e.run(),
            }))}
          />
        )}
      />
    </ChromeBoard>
  ),
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    rightClick(center(itemOf(root, 'a')));
    const body = within(document.body);
    await waitFor(() => expect(body.getByRole('menu')).toBeVisible());
    await userEvent.click(body.getByRole('menuitem', { name: /Duplicate/ }));
    await waitFor(() => expect(root.querySelectorAll('[data-jk="board-item"]').length).toBe(4));
  },
};
