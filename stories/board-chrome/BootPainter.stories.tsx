import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useMemo, useRef, useState } from 'react';
import { expect, waitFor } from 'storybook/test';
import { Board, createMemoryStore, type Camera, type Item } from 'jody-kit/board';
import { paintBoot, serializeBootSnapshot, type BootPaint } from 'jody-kit/board/boot';
import { cardItem, sticky, TOOL_TYPES, WIDGETS } from './shared';

const meta: Meta = {
  title: 'Board chrome/Boot painter',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const items = (): Item[] => [
  { id: 'sec', type: 'section', x: -40, y: -60, w: 1000, h: 420, data: { title: 'This week' } },
  cardItem('a', 0, 20, 'Research'),
  cardItem('b', 300, 20, 'Plan'),
  sticky('s', 620, 0, 'Call the printer before noon', 'butter', { rot: -2 }),
  sticky('t', 0, 420, 'Rename the project folder', 'sky'),
  { id: 'txt', type: 'text', x: 300, y: 440, w: 300, h: 40, data: { text: 'Launch plan' } },
];
const CAM: Camera = { x: 80, y: 100, z: 0.9 };

/**
 * Last session saved `serializeBootSnapshot(store)`. On start the plain-DOM painter draws its silhouettes at once
 * (no React needed); the board mounts after `delay` ms with the same camera, and its `onReady` takes the paint away.
 */
function BootDemo({ delay }: { delay: number | null }) {
  const snapshot = useMemo(() => serializeBootSnapshot(createMemoryStore(items()), { camera: CAM }), []);
  const host = useRef<HTMLDivElement>(null);
  const paint = useRef<BootPaint | null>(null);
  const [cam, setCam] = useState<Camera | null>(null);
  const [mounted, setMounted] = useState(false);
  const store = useMemo(() => createMemoryStore(items()), []);
  useEffect(() => {
    // what an app's boot script does before React: paint into the board's container
    const p = paintBoot(host.current!, snapshot);
    paint.current = p;
    setCam(p.camera);
    const t = delay === null ? null : setTimeout(() => setMounted(true), delay);
    return () => {
      if (t) clearTimeout(t);
      p.dispose();
    };
  }, [snapshot, delay]);
  return (
    <div ref={host} data-testid="boot-host" className="relative h-[560px] w-full bg-[var(--canvas)]">
      <span data-testid="snapshot-size" className="sr-only">
        {snapshot.length}
      </span>
      {mounted && cam && (
        <Board
          store={store}
          widgets={WIDGETS}
          toolTypes={TOOL_TYPES}
          defaultCamera={cam}
          aria-label="Board after boot"
          className="absolute inset-0"
          onReady={() => paint.current?.dispose(true)}
        />
      )}
    </div>
  );
}

/** Paints the snapshot, then hands over to the board after 800 ms. */
export const HandOver: Story = {
  render: () => <BootDemo delay={800} />,
  play: async ({ canvasElement, step }) => {
    const host = canvasElement.querySelector('[data-testid="boot-host"]')!;
    await step('silhouettes first, before the board', async () => {
      await waitFor(() => expect(host.querySelector('[data-jk="board-boot"]')).not.toBeNull());
      await expect(host.querySelectorAll('.jk-boot-item').length).toBe(6);
      await expect(host.querySelector('[data-jk="board"]')).toBeNull();
      await expect(host.querySelector('.jk-boot-item[data-k="n"]')!.textContent).toBe('Call the printer before noon');
    });
    await step('the board mounts at the same place and the paint leaves', async () => {
      await waitFor(() => expect(host.querySelector('[data-jk="board"]')).not.toBeNull(), { timeout: 3000 });
      const painted = host.querySelector<HTMLElement>('.jk-boot-item[data-id="a"]')?.getBoundingClientRect();
      const real = host.querySelector('[data-jk="board-item"][data-id="a"]')!.getBoundingClientRect();
      if (painted) {
        await expect(Math.abs(painted.left - real.left)).toBeLessThan(1.5);
        await expect(Math.abs(painted.top - real.top)).toBeLessThan(1.5);
      }
      await waitFor(() => expect(host.querySelector('[data-jk="board-boot"]')).toBeNull(), { timeout: 2000 });
    });
  },
};

/** The paint alone (the board never mounts), for screenshots. */
export const Painted: Story = {
  render: () => <BootDemo delay={null} />,
};
