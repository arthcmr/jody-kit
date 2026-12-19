import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useRef, useState } from 'react';
import { expect, waitFor } from 'storybook/test';
import { Board, defineWidget, zone, type BoardRuntime, type DragMode, type Item, type WheelMode } from 'jody-kit/board';
import { WIDGETS, cardItem, nestedItems, storeOf } from './widgets';
import { boardOf, drag, hover, itemOf, key, tap } from './play';

const meta: Meta = {
  title: 'Board/Modes and moving around',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

/** A section that is selected by a click on its empty inside (the kit's section corner set). */
const roomWidget = defineWidget({
  type: 'room',
  title: 'Section',
  render: () => (
    <div className="h-full w-full rounded-[24px] bg-[var(--panel)]/60 shadow-[0_0_0_1px_var(--pline)]">
      <div data-jk-part="header" className="pointer-events-auto px-4 py-3 text-[13px] text-ink/70">
        Planning
      </div>
    </div>
  ),
  caps: zone({ min: { w: 240, h: 160 }, handles: { set: 'section' } }),
});
const widgets = [...WIDGETS, roomWidget];

const items = (): Item[] => [
  { id: 'room', type: 'room', x: 40, y: 40, w: 520, h: 340, data: {} },
  cardItem('a', 80, 120, 'Inside the section'),
  cardItem('b', 640, 60, 'Out on the board'),
  ...nestedItems().map((it) => ({ ...it, x: it.x + 600, y: it.y + 220 })),
];

function Demo() {
  const [dragMode, setDragMode] = useState<DragMode>('pan');
  const [wheelMode, setWheelMode] = useState<WheelMode>('scroll');
  const store = useMemo(() => storeOf(items()), []);
  const ref = useRef<BoardRuntime>(null);
  const btn = (on: boolean) =>
    `rounded-full px-3 py-1 text-[12px] ${on ? 'bg-[var(--acc)] text-[var(--accent-fg)]' : 'text-ink/70'}`;
  return (
    <div className="relative h-[620px] w-full bg-[var(--canvas)]">
      <Board
        ref={ref}
        store={store}
        widgets={widgets}
        defaultCamera={{ x: 0, y: 0, z: 1 }}
        dragMode={dragMode}
        wheelMode={wheelMode}
        aria-label="Modes board"
        className="h-full w-full"
      />
      <div
        role="toolbar"
        aria-label="Canvas settings"
        className="absolute left-1/2 top-3 flex -translate-x-1/2 gap-1 rounded-full bg-[var(--panel)] p-1 shadow-[0_0_0_1px_var(--pline)]"
      >
        <button
          type="button"
          aria-pressed={dragMode === 'select'}
          className={btn(dragMode === 'select')}
          onClick={() => setDragMode('select')}
        >
          Drag selects
        </button>
        <button
          type="button"
          aria-pressed={dragMode === 'pan'}
          className={btn(dragMode === 'pan')}
          onClick={() => setDragMode('pan')}
        >
          Drag pans
        </button>
        <button
          type="button"
          aria-pressed={wheelMode === 'scroll'}
          className={btn(wheelMode === 'scroll')}
          onClick={() => setWheelMode('scroll')}
        >
          Wheel scrolls
        </button>
        <button
          type="button"
          aria-pressed={wheelMode === 'zoom'}
          className={btn(wheelMode === 'zoom')}
          onClick={() => setWheelMode('zoom')}
        >
          Wheel zooms
        </button>
      </div>
    </div>
  );
}

/**
 * Click and drag set to pan (D-96): the empty board moves and glides on after a quick drag (D-109); inside the section a
 * drag still selects and a click selects the section; Shift + drag selects on the open board. E folds the note's
 * steps (D-95); C centres the card under the pointer (D-106).
 */
export const PanModeAndKeys: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    expect(root.getAttribute('data-drag-mode')).toBe('pan');
    const r = root.getBoundingClientRect();
    const at = (x: number, y: number) => ({ x: r.left + x, y: r.top + y });
    const worldX = () => {
      const w = root.querySelector('[data-jk-part="world"]') as HTMLElement;
      const m = /translate\(([-\d.]+)px/.exec(w.style.transform);
      return Number(m?.[1] ?? 0);
    };

    // the empty board pans
    const x0 = worldX();
    await drag(root, at(900, 560), at(780, 560));
    await waitFor(() => expect(worldX()).toBeLessThan(x0 - 100));

    // a click on the empty inside of the section selects it
    const room = itemOf(root, 'room');
    const rr = room.getBoundingClientRect();
    await tap(root, { x: rr.left + rr.width - 30, y: rr.top + rr.height - 30 });
    await waitFor(() => expect(room.getAttribute('data-selected')).toBe(''));

    // hovering there shows the select cursor
    await hover(root, { x: rr.left + rr.width - 40, y: rr.top + rr.height - 40 });
    await waitFor(() => expect(root.getAttribute('data-cursor')).toBe('select'));

    // E over a note with steps folds them
    const n1 = itemOf(root, 'n1');
    const nr = n1.getBoundingClientRect();
    await hover(root, { x: nr.left + nr.width / 2, y: nr.top + nr.height / 2 });
    await key(root, 'e', 'KeyE');
    await waitFor(() => expect(n1.getAttribute('data-folded')).toBe(''));
  },
};

/** The wheel set to zoom (D-101): a mouse wheel notch zooms at the pointer. */
export const WheelZooms: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const zoomBtn = [...canvasElement.querySelectorAll('button')].find((b) => b.textContent === 'Wheel zooms')!;
    zoomBtn.click();
    await waitFor(() => expect(zoomBtn.getAttribute('aria-pressed')).toBe('true'));
    const r = root.getBoundingClientRect();
    const camZ = () => Number(root.style.getPropertyValue('--cam-z') || 1);
    const z0 = camZ();
    root.dispatchEvent(
      new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        clientX: r.left + 400,
        clientY: r.top + 300,
        deltaX: 0,
        deltaY: 100,
        deltaMode: 0,
      }),
    );
    await waitFor(() => expect(camZ()).toBeLessThan(z0));
  },
};
