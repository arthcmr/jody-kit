import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor } from 'storybook/test';
import { MiniMap, useBoardRuntime, useCamera, type Item } from 'jody-kit/board';
import { boardOf, center, drag, itemOf } from '../board/play';
import { ChromeBoard, cardItem, frame, sticky } from './shared';

const meta: Meta = {
  title: 'Board chrome/Mini map',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const items = (): Item[] => [
  { id: 'sec', type: 'section', x: -40, y: -60, w: 760, h: 420, data: { title: 'This week' } },
  cardItem('a', 0, 20, 'Research'),
  cardItem('b', 300, 20, 'Plan'),
  sticky('s', 0, 200, 'Read the research draft tonight', 'pink'),
  sticky('t', 1400, 700, 'Questions for the vendor call', 'mint'),
  cardItem('far', 1900, 1100, 'Far away'),
];

/** The camera as text, for the play tests. */
function CamReadout() {
  const cam = useCamera();
  useBoardRuntime();
  return (
    <output data-testid="cam" className="sr-only">
      {`${Math.round(cam.x)},${Math.round(cam.y)},${cam.z.toFixed(3)}`}
    </output>
  );
}
const camOf = (el: Element) => (el.querySelector('[data-testid="cam"]')?.textContent ?? '').split(',').map(Number);
const mapOf = (el: Element) => el.querySelector<SVGSVGElement>('[data-jk="minimap"] svg')!;

/** Everything on the board in small, with the orange box for the part on screen. Click or drag in it to move there. */
export const Default: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with a mini map">
      <MiniMap autoHide={false} />
      <CamReadout />
    </ChromeBoard>
  ),
  play: async ({ canvasElement, step }) => {
    const root = boardOf(canvasElement);
    const map = mapOf(canvasElement);
    await step('one shape per item and the view box', async () => {
      await expect(map.querySelectorAll('.jk-minimap-shape').length).toBe(6);
      await expect(map.querySelector('[data-jk-part="view"]')).not.toBeNull();
    });
    await step('a click centres the view there; a drag keeps moving it', async () => {
      const before = camOf(canvasElement);
      const r = map.getBoundingClientRect();
      await userEvent.pointer({
        keys: '[MouseLeft]',
        target: map,
        coords: { clientX: r.right - 6, clientY: r.bottom - 6 },
      });
      await waitFor(() => expect(camOf(canvasElement)[0]).toBeLessThan(before[0]! - 200));
      const mid = camOf(canvasElement);
      await userEvent.pointer([
        { keys: '[MouseLeft>]', target: map, coords: { clientX: r.right - 6, clientY: r.bottom - 6 } },
        { target: map, coords: { clientX: r.left + 10, clientY: r.top + 10 } },
        { keys: '[/MouseLeft]', target: map, coords: { clientX: r.left + 10, clientY: r.top + 10 } },
      ]);
      await waitFor(() => expect(camOf(canvasElement)[0]).toBeGreaterThan(mid[0]!));
    });
    await step('arrow keys pan', async () => {
      map.focus();
      const before = camOf(canvasElement);
      await userEvent.keyboard('{ArrowRight}');
      await waitFor(() => expect(camOf(canvasElement)[0]).toBeLessThan(before[0]!));
    });
    await step('it follows a drag live', async () => {
      // bring the cards back into view first
      const r = map.getBoundingClientRect();
      await userEvent.pointer({
        keys: '[MouseLeft]',
        target: map,
        coords: { clientX: r.left + 30, clientY: r.top + 20 },
      });
      await frame();
      const shape = () => map.querySelector('[data-id="b"]')!.getAttribute('x');
      const x0 = shape();
      const c = center(itemOf(root, 'b'));
      let moved = false;
      await drag(root, c, { x: c.x + 200, y: c.y }, 'mouse', 6, () => {
        if (shape() !== x0) moved = true;
      });
      await expect(moved).toBe(true);
    });
  },
};

/** Fades 1.2 s after the view stops moving, as in jody-app; it comes back when you pan or zoom, or hover it. */
export const AutoHide: Story = {
  render: () => (
    <ChromeBoard items={items} label="Board with a fading mini map">
      <MiniMap />
    </ChromeBoard>
  ),
};

/** On a phone the map folds into a button. */
export const Phone: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: () => (
    <ChromeBoard items={items} label="Board with a folded mini map" className="h-[560px] w-[360px] bg-[var(--canvas)]">
      <MiniMap collapsible autoHide={false} />
    </ChromeBoard>
  ),
  play: async ({ canvasElement }) => {
    const btn = canvasElement.querySelector<HTMLButtonElement>('[data-jk="minimap"][data-collapsed]')!;
    await expect(btn).toHaveAccessibleName('Show the mini map');
    await userEvent.click(btn);
    await waitFor(() => expect(mapOf(canvasElement)).not.toBeNull());
  },
};
