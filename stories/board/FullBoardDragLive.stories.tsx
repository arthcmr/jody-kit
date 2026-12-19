import { StrictMode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { createMemoryStore, type BoardRuntime, type Item } from 'jody-kit/board';
import { FullBoard } from 'jody-kit/board/full';
import { areaWidget, frameWidget } from 'jody-kit/items';
import { cardWidgets, dataWidgets } from 'jody-kit/widgets';
import { FIXED_NOW } from 'jody-kit/fixtures';
import { boardOf, center, itemOf, moveTo, press, release, xyOf } from './play';

const meta: Meta = {
  title: 'Board/FullBoard drag live (StrictMode)',
  parameters: { layout: 'fullscreen', a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } },
};
export default meta;
type Story = StoryObj;

type P = { x: number; y: number };
const sticky: Item = {
  id: 'st',
  type: 'sticky',
  x: 0,
  y: 0,
  w: 200,
  h: 160,
  by: 'you',
  data: { text: 'Drag me', color: 'butter', colorSet: true },
};
const note: Item = {
  id: 'card',
  type: 'note',
  x: 320,
  y: 0,
  w: 300,
  h: 220,
  by: 'jody',
  data: cardWidgets.find((d) => d.type === 'note')!.sample('card', FIXED_NOW),
};
const listSample = dataWidgets.find((d) => d.type === 'widget-list')!.sample('list', FIXED_NOW);
const list: Item = {
  id: 'list',
  type: 'widget-list',
  x: 740,
  y: 0,
  w: listSample.w,
  h: listSample.h,
  by: 'jody',
  data: listSample.data,
};
// containers far apart: nothing near them stops a drag at the safe gap
const kanban = frameWidget.sample(1, { x: 0, y: 520 }, 'kanban');
const section = areaWidget.sample(1, { x: 0, y: 1400 }, 'sec');

let rt: BoardRuntime | null = null;

/** FullBoard as the playground mounts it, under StrictMode (effects run, clean up and run again). */
function Demo() {
  const store = createMemoryStore([sticky, note, list, ...kanban, ...section]);
  return (
    <StrictMode>
      <div style={{ position: 'relative', height: '100vh' }}>
        <FullBoard
          store={store}
          now={() => FIXED_NOW}
          timeZone="UTC"
          defaultCamera={{ x: 60, y: 80, z: 0.5 }}
          minimap={false}
          style={{ position: 'absolute', inset: 0 }}
          aria-label="Full board"
          onReady={(r) => (rt = r)}
        />
      </div>
    </StrictMode>
  );
}

/** Where a person grabs each kind: a note anywhere, a widget by a list row (late drag), containers by their handles. */
function grabPoint(root: HTMLElement, id: string): P {
  const el = itemOf(root, id);
  const part = (sel: string) => el.querySelector(sel) as HTMLElement | null;
  const at = (h: HTMLElement) => {
    const r = h.getBoundingClientRect();
    return { x: r.left + Math.min(24, r.width / 2), y: r.top + r.height / 2 };
  };
  if (id === 'list') return center(part('[data-jk-part="row"]') ?? el); // a row button: drags after 6 px
  if (id === 'kanban') return at(part('.cursor-grab')!); // the frame's header
  if (id === 'sec') return at(part('[data-jk-part="name"]')!); // the section's title chip
  return center(el);
}

/** The wrapper's place on screen, from its transform (the lift scale and a growing height do not move it). */
const placeOf = (root: HTMLElement, id: string): P => {
  const w = xyOf(itemOf(root, id));
  return rt!.camera.worldToScreen(w);
};

/**
 * How far a card may sit from the pointer: alignment snapping is always on, as in the app (guides only show with Shift),
 * and pulls an edge or centre up to SNAP_TOL (6) screen px onto a neighbour's. Anything beyond that is lag.
 */
const NEAR = 6.5;

/** Drag by (48, 36) screen px; mid-drag the card must sit under the pointer (1:1), then commit where it was shown, then undo. */
async function dragLive(root: HTMLElement, id: string, member?: string) {
  rt!.clearSelection();
  const from = grabPoint(root, id);
  const c0 = placeOf(root, id);
  const m0 = member ? placeOf(root, member) : null;
  await press(root, from);
  for (let i = 1; i <= 6; i++) await moveTo(root, { x: from.x + 8 * i, y: from.y + 6 * i });
  const mid = placeOf(root, id);
  await expect(Math.abs(mid.x - c0.x - 48)).toBeLessThan(NEAR);
  await expect(Math.abs(mid.y - c0.y - 36)).toBeLessThan(NEAR);
  if (member && m0) {
    const mm = placeOf(root, member);
    await expect(Math.abs(mm.x - m0.x - (mid.x - c0.x))).toBeLessThan(1);
    await expect(Math.abs(mm.y - m0.y - (mid.y - c0.y))).toBeLessThan(1);
  }
  await release(root, { x: from.x + 48, y: from.y + 36 });
  const after = placeOf(root, id);
  await expect(Math.abs(after.x - mid.x)).toBeLessThan(1); // lands where it was shown
  await expect(Math.abs(after.y - mid.y)).toBeLessThan(1);
  rt!.undo();
  await waitFor(() => expect(Math.abs(placeOf(root, id).x - c0.x)).toBeLessThan(2));
}

/**
 * The owner's "the card doesn't move with the cursor" and "I can't move a section", under StrictMode: a sticky, a card,
 * a data widget (grabbed by a list row), a Kanban frame (by its header, carrying its cards) and a Section (by its title
 * chip, carrying the notes inside it) follow the pointer while the button is down, and land where they are dropped.
 */
export const FollowsThePointer: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement, step }) => {
    const root = boardOf(canvasElement);
    await waitFor(() => expect(rt).not.toBeNull());
    await waitFor(() => expect(itemOf(root, 'sec')).not.toBeNull());
    const kanbanCard = kanban.find((it) => it.parent?.id === 'kanban')!.id;
    const secNote = section.find((it) => it.id !== 'sec')!.id;
    await step('sticky', () => dragLive(root, 'st'));
    await step('card', () => dragLive(root, 'card'));
    await step('data widget, from a list row', () => dragLive(root, 'list'));
    await step('Kanban frame, from its header, with its cards', () => dragLive(root, 'kanban', kanbanCard));
    await step('Section, from its title chip, with the notes inside', () => dragLive(root, 'sec', secNote));
  },
};
