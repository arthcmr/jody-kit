import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { ZoomControls, type Item } from 'jody-kit/board';
import { ChromeBoard, cardItem, sticky } from './shared';

const meta: Meta = {
  title: 'Board chrome/Zoom controls',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const items = (): Item[] => [
  cardItem('a', 0, 20, 'Research'),
  cardItem('b', 300, 20, 'Plan'),
  sticky('s', 620, 0, 'Book the room', 'sky'),
];

const pct = (el: HTMLElement) =>
  Number(
    within(el)
      .getByRole('button', { name: /^Zoom \d+%/ })
      .textContent!.replace('%', ''),
  );

/** Minus, the zoom as shown (40% to 150%; click for 100%), plus, and fit. */
export const Default: Story = {
  render: () => (
    <ChromeBoard items={items} camera={{ x: 40, y: 40, z: 0.9 }} label="Board with zoom controls">
      <ZoomControls />
    </ChromeBoard>
  ),
  play: async ({ canvasElement, step }) => {
    const el = canvasElement as HTMLElement;
    const bar = within(el).getByRole('toolbar', { name: 'Zoom' });
    await step('starts at 100%', async () => {
      await expect(pct(el)).toBe(100);
    });
    await step('zoom in stops at 150%', async () => {
      for (let i = 0; i < 4; i++) await userEvent.click(within(bar).getByRole('button', { name: 'Zoom in' }));
      await waitFor(() => expect(pct(el)).toBe(150));
      await expect(within(bar).getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    });
    await step('zoom out stops at 40%', async () => {
      for (let i = 0; i < 14; i++) {
        const b = within(bar).getByRole('button', { name: 'Zoom out' });
        if ((b as HTMLButtonElement).disabled) break;
        await userEvent.click(b);
      }
      await waitFor(() => expect(pct(el)).toBe(40));
    });
    await step('the percentage goes back to 100%, fit frames everything', async () => {
      await userEvent.click(within(bar).getByRole('button', { name: /^Zoom 40%/ }));
      await waitFor(() => expect(pct(el)).toBe(100));
      await userEvent.click(within(bar).getByRole('button', { name: 'Zoom in' }));
      await waitFor(() => expect(pct(el)).toBeGreaterThan(100));
      // everything fits at 100%, which is also the most a fit zooms in
      await userEvent.click(within(bar).getByRole('button', { name: 'Zoom to fit' }));
      await waitFor(() => expect(pct(el)).toBe(100));
    });
    await step('keyboard: Enter on a button zooms, the board does not take the key', async () => {
      within(bar).getByRole('button', { name: 'Zoom out' }).focus();
      const before = pct(el);
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(pct(el)).toBeLessThan(before));
    });
  },
};
