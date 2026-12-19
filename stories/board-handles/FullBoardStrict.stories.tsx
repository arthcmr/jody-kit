import { StrictMode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { createMemoryStore, type BoardRuntime, type Item } from 'jody-kit/board';
import { FullBoard } from 'jody-kit/board/full';
import { dataWidgets } from 'jody-kit/widgets';
import { FIXED_NOW } from 'jody-kit/fixtures';
import { boardOf, hover, itemOf } from '../board/play';

const meta: Meta = {
  title: 'Board handles/FullBoard StrictMode',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const sticky = (id: string, x: number, y: number, text: string): Item => ({
  id,
  type: 'sticky',
  x,
  y,
  w: 220,
  h: 180,
  by: 'you',
  data: { text, color: 'butter', colorSet: true },
});
const widget = (type: string, id: string, x: number, y: number): Item => {
  const s = dataWidgets.find((d) => d.type === type)!.sample(id, FIXED_NOW);
  return { id, type, x, y, w: s.w, h: s.h, by: 'jody', data: s.data };
};

let rt: BoardRuntime | null = null;

/** The master board as the playground mounts it: FullBoard under React StrictMode (effects run, clean up, run again). */
function Demo() {
  const store = createMemoryStore([
    sticky('s1', 40, 40, 'Try the shorter onboarding'),
    widget('widget-kpi', 'kpi', 340, 40),
  ]);
  return (
    <StrictMode>
      <div style={{ position: 'relative', height: '100vh' }}>
        <FullBoard
          store={store}
          now={() => FIXED_NOW}
          timeZone="UTC"
          defaultCamera={{ x: 80, y: 80, z: 1 }}
          style={{ position: 'absolute', inset: 0 }}
          aria-label="Full board"
          onReady={(r) => (rt = r)}
        />
      </div>
    </StrictMode>
  );
}

const cursorAt = (x: number, y: number) => {
  const el = document.elementFromPoint(x, y);
  return el ? getComputedStyle(el).cursor : '';
};

/**
 * Guards the owner's three playground bugs: under StrictMode the overlay must mount once, draw the selected ring
 * around the card, and every zone must show a custom `url(...)` cursor, not the browser's.
 */
export const SelectedAndCursors: Story = {
  render: () => <Demo />,
  parameters: { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } },
  play: async ({ canvasElement, step }) => {
    const root = boardOf(canvasElement);
    await waitFor(() => expect(itemOf(root, 's1')).not.toBeNull());
    await waitFor(() => expect(rt).not.toBeNull());

    await step('one overlay layer with its own stylesheet', async () => {
      expect(root.querySelectorAll('[data-jk="handles"]').length).toBe(1);
      expect(root.querySelectorAll('style[data-jk-part="css"]').length).toBe(1);
    });

    await step('the selected ring wraps the card', async () => {
      rt!.select(['s1']);
      const ring = await waitFor(() => {
        const r = root.querySelector('[data-jk-part="ring"]') as SVGGraphicsElement | null;
        expect(r).not.toBeNull();
        return r!;
      });
      const a = ring.getBoundingClientRect();
      const b = itemOf(root, 's1').getBoundingClientRect();
      expect(a.width).toBeGreaterThan(b.width);
      expect(a.height).toBeGreaterThan(b.height);
      expect(Math.abs(a.left + a.width / 2 - (b.left + b.width / 2))).toBeLessThan(2);
      expect(Math.abs(a.top + a.height / 2 - (b.top + b.height / 2))).toBeLessThan(2);
      expect(a.left).toBeGreaterThan(b.left - 16);
      expect(a.right).toBeLessThan(b.right + 16);
    });

    await step('every zone shows a custom cursor', async () => {
      const b = itemOf(root, 's1').getBoundingClientRect();
      const zones: Record<string, { x: number; y: number }> = {
        body: { x: b.left + b.width / 2, y: b.top + b.height / 2 },
        e: { x: b.right - 2, y: b.top + b.height * 0.3 },
        s: { x: b.left + b.width * 0.3, y: b.bottom - 2 },
        se: { x: b.right - 2, y: b.bottom - 2 },
        nw: { x: b.left + 2, y: b.top + 2 },
      };
      for (const [zone, p] of Object.entries(zones)) {
        await hover(root, p);
        await waitFor(() =>
          expect({ zone, cursor: cursorAt(p.x, p.y) }).toEqual({ zone, cursor: expect.stringMatching(/^url\(/) }),
        );
      }
      const k = itemOf(root, 'kpi').getBoundingClientRect();
      const p = { x: k.left + k.width / 2, y: k.top + k.height / 2 };
      await hover(root, p);
      await waitFor(() => expect(cursorAt(p.x, p.y)).toMatch(/^url\(/));
    });
  },
};
