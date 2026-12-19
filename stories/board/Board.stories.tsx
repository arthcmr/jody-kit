import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useRef, useState } from 'react';
import { expect, waitFor } from 'storybook/test';
import { Board, useCamera, useSelection, type BoardRuntime, type Item, type Tool } from 'jody-kit/board';
import { HandlesOverlay } from 'jody-kit/board/handles';
import { TOOL_TYPES, WIDGETS, basicItems, cardItem, containerItems, manyItems, nestedItems, storeOf } from './widgets';
import { boardOf, center, drag, itemOf, key, tap, xyOf } from './play';

const meta: Meta = {
  title: 'Board/Board',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const CAM = { x: 40, y: 40, z: 1 };
const frame = 'h-[560px] w-full bg-[var(--canvas)]';

/** Zoom and selection readout: a child layer using the board hooks. */
function Status() {
  const cam = useCamera();
  const sel = useSelection();
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-[var(--panel)] px-3 py-1 text-[12px] text-ink/70 shadow-[0_0_0_1px_var(--pline)]">
      {Math.round((cam.z / 0.9) * 100)}% · {sel.length} selected
    </div>
  );
}

function ToolBar({ tool, onTool }: { tool: Tool; onTool: (t: Tool) => void }) {
  const tools: Tool[] = ['select', 'pan', 'sticky', 'section', 'text', 'draw'];
  return (
    <div
      role="toolbar"
      aria-label="Tools"
      className="absolute left-1/2 top-3 flex -translate-x-1/2 gap-1 rounded-full bg-[var(--panel)] p-1 shadow-[0_0_0_1px_var(--pline)]"
    >
      {tools.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={tool === t}
          onClick={() => onTool(t)}
          className={`rounded-full px-3 py-1 text-[12px] capitalize ${tool === t ? 'bg-[var(--acc)] text-[var(--accent-fg)]' : 'text-ink/70'}`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

function Demo({
  items,
  overlay = false,
  readOnly = false,
  label = 'Board',
}: {
  items: () => Item[];
  overlay?: boolean;
  readOnly?: boolean;
  label?: string;
}) {
  const store = useMemo(() => storeOf(items()), [items]);
  const [tool, setTool] = useState<Tool>('select');
  const ref = useRef<BoardRuntime>(null);
  return (
    <Board
      ref={ref}
      store={store}
      widgets={WIDGETS}
      toolTypes={TOOL_TYPES}
      tool={tool}
      onToolChange={setTool}
      defaultCamera={CAM}
      readOnly={readOnly}
      aria-label={label}
      className={frame}
      overlay={overlay ? <HandlesOverlay /> : undefined}
    >
      {!readOnly && <ToolBar tool={tool} onTool={setTool} />}
      <Status />
    </Board>
  );
}

/** Cards and a sticky. Click to select, drag to move, pull an edge to resize, drag the empty canvas for a marquee. */
export const Basic: Story = {
  render: () => <Demo items={basicItems} />,
  play: async ({ canvasElement, step }) => {
    const root = boardOf(canvasElement);
    await step('select', async () => {
      await tap(root, center(itemOf(root, 'a')));
      await waitFor(() => expect(itemOf(root, 'a')).toHaveAttribute('data-selected'));
    });
    await step('drag commits one move, undo puts it back', async () => {
      const before = xyOf(itemOf(root, 'b'));
      const c = center(itemOf(root, 'b'));
      await drag(root, c, { x: c.x + 60, y: c.y + 140 });
      await waitFor(() => expect(xyOf(itemOf(root, 'b'))).not.toEqual(before));
      await key(root, 'z', 'KeyZ', { metaKey: true });
      await waitFor(() => expect(xyOf(itemOf(root, 'b'))).toEqual(before));
    });
    await step('resize stops at the minimum', async () => {
      const el = itemOf(root, 'c');
      await tap(root, center(el));
      const r = el.getBoundingClientRect();
      await drag(root, { x: r.right + 2, y: r.top + r.height / 2 }, { x: r.left - 200, y: r.top + r.height / 2 });
      await waitFor(() => expect(itemOf(root, 'c').style.width).toBe('160px'));
    });
    await step('marquee', async () => {
      const r = root.getBoundingClientRect();
      await drag(root, { x: r.left + 10, y: r.top + 10 }, { x: r.left + 620, y: r.top + 200 });
      await waitFor(() => expect(itemOf(root, 'a')).toHaveAttribute('data-selected'));
      await expect(itemOf(root, 'b')).toHaveAttribute('data-selected');
    });
    await step('keyboard nudge', async () => {
      await tap(root, center(itemOf(root, 'a')));
      const before = xyOf(itemOf(root, 'a'));
      await key(root, 'ArrowRight', 'ArrowRight');
      await waitFor(() => expect(xyOf(itemOf(root, 'a')).x).toBe(before.x + 8));
    });
  },
};

/** The same board with the handles overlay mounted through the `overlay` slot. */
export const WithHandles: Story = {
  render: () => <Demo items={basicItems} overlay />,
};

/** 500 cards: only those near the view are rendered (culling). Scroll or pinch to move around. */
export const ManyItems: Story = {
  render: () => <Demo items={() => manyItems(500)} />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    await waitFor(() => expect(root.querySelectorAll('[data-jk="board-item"]').length).toBeGreaterThan(0));
    await expect(root.querySelectorAll('[data-jk="board-item"]').length).toBeLessThan(500);
  },
};

const linkedItems = (): Item[] => [
  cardItem('l1', 40, 60, 'One'),
  cardItem('l2', 300, 60, 'Two'),
  cardItem('l3', 560, 60, 'Three'),
  cardItem('free', 40, 300, 'Drag me next to the row'),
];

/** Three cards linked in a row (Cmd+L on a selection). Drag one and the row moves; pull the seam to resize both. */
export const LinkedGroup: Story = {
  render: () => {
    function Linked() {
      const store = useMemo(() => storeOf(linkedItems()), []);
      return (
        <Board
          store={store}
          widgets={WIDGETS}
          defaultCamera={CAM}
          className={frame}
          aria-label="Linked group"
          onReady={(rt) => rt.link(['l1', 'l2', 'l3'])}
        >
          <Status />
        </Board>
      );
    }
    return <Linked />;
  },
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    await waitFor(() => expect(itemOf(root, 'l2').getAttribute('style')).toBeTruthy());
    const before = xyOf(itemOf(root, 'l3'));
    const c = center(itemOf(root, 'l1'));
    await drag(root, c, { x: c.x, y: c.y + 120 });
    await waitFor(() => expect(xyOf(itemOf(root, 'l3')).y).toBeGreaterThan(before.y));
  },
};

/** A To do / Doing / Done frame and a section. Drag a card into a column. */
export const DropIntoContainers: Story = {
  render: () => <Demo items={containerItems} />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const c = center(itemOf(root, 't1'));
    const target = itemOf(root, 'kanban').getBoundingClientRect();
    await drag(root, c, { x: target.left + target.width / 6, y: target.top + target.height / 2 });
    await waitFor(() => {
      const r = itemOf(root, 't1').getBoundingClientRect();
      expect(r.top).toBeLessThan(target.bottom);
    });
  },
};

/** Sticky notes with steps underneath. Drag a note under another to nest it; Enter on a selected note adds a step. */
export const NestedNotes: Story = {
  render: () => <Demo items={nestedItems} />,
};

/** Two boards on one page: selection, camera and undo are their own. */
export const TwoBoards: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-2">
      <Demo items={basicItems} label="Left board" />
      <Demo items={basicItems} label="Right board" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [left, right] = Array.from(canvasElement.querySelectorAll<HTMLElement>('[data-jk="board"]'));
    await tap(left!, center(itemOf(left!, 'a')));
    await waitFor(() => expect(itemOf(left!, 'a')).toHaveAttribute('data-selected'));
    await expect(itemOf(right!, 'a')).not.toHaveAttribute('data-selected');
  },
};

/** Look and pan only: a drag pans, nothing moves. */
export const ReadOnly: Story = {
  render: () => <Demo items={basicItems} readOnly label="Read-only board" />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    await expect(root).toHaveAttribute('data-view-only');
    const before = xyOf(itemOf(root, 'a'));
    const c = center(itemOf(root, 'a'));
    await drag(root, c, { x: c.x + 80, y: c.y + 80 });
    await expect(xyOf(itemOf(root, 'a'))).toEqual(before);
  },
};

/** Touch: one finger pans, a tap selects, a 350 ms press lifts a card, two fingers pinch. */
export const Touch: Story = {
  render: () => <Demo items={basicItems} label="Touch board" />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    await tap(root, center(itemOf(root, 'a')), 'touch');
    await waitFor(() => expect(itemOf(root, 'a')).toHaveAttribute('data-selected'));
    const before = xyOf(itemOf(root, 'b'));
    const c = center(itemOf(root, 'b'));
    // a quick one-finger drag pans: the card keeps its place on the board
    await drag(root, c, { x: c.x + 40, y: c.y + 40 }, 'touch');
    await expect(xyOf(itemOf(root, 'b'))).toEqual(before);
  },
};
