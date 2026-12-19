import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { createMemoryStore, type BoardRuntime, type Item, type MemoryBoardStore } from 'jody-kit/board';
import { FullBoard, type FullBoardProps } from 'jody-kit/board/full';
import { dataWidgets, cardWidgets } from 'jody-kit/widgets';
import { FIXED_NOW } from 'jody-kit/fixtures';
import { boardOf, center, drag, itemOf, moveTo, press, release } from '../board/play';

const meta: Meta = {
  title: 'Board full/FullBoard',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const sticky = (id: string, x: number, y: number, text: string, color = 'butter'): Item => ({
  id,
  type: 'sticky',
  x,
  y,
  w: 200,
  h: 160,
  by: 'you',
  data: { text, color, colorSet: true },
});
const doc = (id: string, x: number, y: number, title: string): Item => ({
  id,
  type: 'doc',
  x,
  y,
  w: 300,
  h: 300,
  by: 'you',
  data: { title, kind: 'markdown', text: `# ${title}\nA short draft for the next review.` },
});
const widget = (type: string, id: string, x: number, y: number, extra: Partial<Item> = {}): Item => {
  const s = dataWidgets.find((d) => d.type === type)!.sample(id, FIXED_NOW);
  return { id, type, x, y, w: s.w, h: s.h, by: 'jody', data: s.data, ...extra };
};
const slack = (id: string, extra: Partial<Item> = {}): Item => ({
  id,
  type: 'slack',
  x: 0,
  y: 0,
  w: 380,
  h: 420,
  by: 'jody',
  data: cardWidgets.find((d) => d.type === 'slack')!.sample(id, FIXED_NOW),
  ...extra,
});

const items = (): Item[] => [
  sticky('s1', 40, 40, 'Try the shorter onboarding on Monday'),
  sticky('s2', 280, 40, 'Follow up on the venue quote', 'pink'),
  widget('widget-kpi', 'kpi', 40, 260),
  doc('doc-a', 300, 380, 'Roadmap'),
  // clear of the right dock window (it covers the board's right 368 px)
  doc('doc-b', 480, 720, 'Survey'),
  { id: 'line', type: 'edge', x: 0, y: 0, w: 0, h: 0, data: { from: 'doc-a', to: 'doc-b' } },
  widget('widget-links', 'docked-links', 0, 0, { dock: { side: 'left', col: 0, row: 0, w: 340 } }),
  slack('docked-slack', { dock: { side: 'right', col: 0, row: 0, w: 360 } }),
];

// the play tests read the runtime and the store of the story on screen
let rt: BoardRuntime | null = null;
let store: MemoryBoardStore | null = null;

function Demo(props: Partial<FullBoardProps> & { make?: () => Item[] }) {
  const { make = items, ...rest } = props;
  store = createMemoryStore(make());
  return (
    <div style={{ position: 'relative', height: '100vh' }}>
      <FullBoard
        store={store}
        now={() => FIXED_NOW}
        timeZone="UTC"
        defaultCamera={{ x: 380, y: 80, z: 0.8 }}
        style={{ position: 'absolute', inset: 0 }}
        aria-label="Full board"
        onReady={(r) => (rt = r)}
        {...rest}
      />
    </div>
  );
}

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

/**
 * The whole board from the kit: every widget, the handles, the right-click menu (the overlays ContextMenu), the
 * selection bar (the sticky bar for stickies), lines and arrows, zoom, and docked windows in the dock
 * sidebars. Drag a card to the left or right edge to dock it; drag a docked window's header into the board to float it.
 */
export const Default: Story = {
  render: () => <Demo dock={{ mode: 'sidebars' }} />,
  play: async ({ canvasElement, step }) => {
    const root = boardOf(canvasElement);
    const body = within(document.body);
    await waitFor(() => expect(root.querySelectorAll('[data-jk="docked"]').length).toBe(2));
    // the windows are placed where the layout puts them from the start: no easing in from before the board had a size
    // (the right one swept across the board and took the presses meant for the cards under it)
    await frame();
    await frame();
    for (const [id, want] of Object.entries(rt!.dockRects!())) {
      const r = root.querySelector(`[data-jk="docked"][data-id="${id}"]`)!.getBoundingClientRect();
      await expect(Math.round(r.left - root.getBoundingClientRect().left)).toBe(Math.round(want.x));
    }

    await step('right-click menu: Duplicate runs', async () => {
      const n = store!.getOrder().length;
      const c = center(itemOf(root, 's2'));
      itemOf(root, 's2').dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: c.x, clientY: c.y, button: 2 }),
      );
      const menu = await body.findByRole('menu');
      await userEvent.click(within(menu).getByRole('menuitem', { name: /Duplicate/ }));
      await waitFor(() => expect(store!.getOrder().length).toBe(n + 1));
    });

    await step('selection bar: change a sticky colour', async () => {
      rt!.select(['s1']);
      const bar = await waitFor(() => {
        const b = canvasElement.querySelector('[data-jk="sticky-bar"]') as HTMLElement | null;
        expect(b).not.toBeNull();
        return b!;
      });
      await userEvent.click(within(bar).getByRole('button', { name: 'Colour' }));
      const swatch = await waitFor(() => {
        const b = [...bar.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === 'Green');
        expect(b).toBeTruthy();
        return b!;
      });
      await userEvent.click(swatch);
      await waitFor(() => expect((store!.getItem('s1')!.data as { color: string }).color).not.toBe('butter'));
    });

    await step('the line follows a drag', async () => {
      const line = () =>
        [...root.querySelectorAll('[data-jk="edge-layer"] .jk-edge-line')].map((p) => p.getAttribute('d')).join('|');
      const d0 = line();
      await expect(d0).not.toBe('');
      // the bars and menus of the steps before have gone: the press lands on the card
      await waitFor(() => {
        const bb = itemOf(root, 'doc-b').getBoundingClientRect();
        const h = document.elementFromPoint(bb.left + 40, bb.top + 14);
        expect(h?.closest('[data-jk="board-item"]')?.getAttribute('data-id')).toBe('doc-b');
      });
      await frame();
      const b = itemOf(root, 'doc-b').getBoundingClientRect();
      const from = { x: b.left + 40, y: b.top + 14 };
      await drag(root, from, { x: from.x - 120, y: from.y + 40 });
      await expect(store!.getItem('doc-b')!.dock).toBeUndefined();
      await waitFor(() => expect(line()).not.toBe(d0));
    });

    await step('dock a card by dragging it to the left edge', async () => {
      const r = root.getBoundingClientRect();
      const kpi = itemOf(root, 'kpi');
      const c = center(kpi.querySelector('[data-jk-part="header"]') ?? kpi);
      await drag(root, c, { x: r.left + 8, y: r.top + r.height / 2 }, 'mouse', 16);
      await waitFor(() => expect(store!.getItem('kpi')!.dock?.side).toBe('left'));
      await waitFor(() => expect(root.querySelector('[data-jk="docked"][data-id="kpi"]')).not.toBeNull());
    });

    await step('float it back by dragging its header into the board', async () => {
      const win = root.querySelector('[data-jk="docked"][data-id="kpi"]') as HTMLElement;
      const head = win.querySelector('[data-jk-part="header"]') as HTMLElement;
      const from = center(head);
      const r = root.getBoundingClientRect();
      const to = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      const fire = (type: string, p: { x: number; y: number }, target: Element) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            clientX: p.x,
            clientY: p.y,
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true,
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
          }),
        );
      fire('pointerdown', { x: from.x - 60, y: from.y }, head);
      for (let i = 1; i <= 8; i++) {
        fire(
          'pointermove',
          { x: from.x - 60 + ((to.x - from.x + 60) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 },
          window.document.body,
        );
        await frame();
      }
      fire('pointerup', to, window.document.body);
      await waitFor(() => expect(store!.getItem('kpi')!.dock).toBeUndefined());
      await waitFor(() => expect(itemOf(root, 'kpi')).not.toBeNull());
    });
  },
};

/** The mini map is off by default (app D-109); pass `minimap` to show it. */
export const WithMiniMap: Story = {
  render: () => <Demo minimap={{ autoHide: false }} />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('[data-jk="minimap"]')).not.toBeNull());
  },
};

export const NoMiniMapByDefault: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('[data-jk="zoom-controls"]')).not.toBeNull());
    await expect(canvasElement.querySelector('[data-jk="minimap"]')).toBeNull();
  },
};

export const Dark: Story = {
  render: () => <Demo minimap={{ autoHide: false }} />,
  globals: { theme: 'dark' },
};

/** On a narrow board the dock sidebars become a button per side that opens a bottom sheet. */
export const NarrowSheets: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: () => <Demo dock={{ mode: 'sheets' }} />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const open = await within(root).findByRole('button', { name: 'Left dock, 1 docked' });
    await userEvent.click(open);
    const sheet = await within(document.body).findByRole('dialog');
    await waitFor(() => expect(sheet.querySelector('[data-jk="docked"][data-id="docked-links"]')).not.toBeNull());
  },
};

/** Every piece can be switched off: here only the board, the handles and the menu. */
export const Lean: Story = {
  render: () => <Demo selectionBar={false} edges={false} zoom={false} dock={false} />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    await expect(
      root.querySelector('[data-jk="minimap"], [data-jk="zoom-controls"], [data-jk="dock-layer"]'),
    ).toBeNull();
  },
};

// ------------------------------------------------------------------ docking, sections and steps (sync to jody-app 12424b6)

const CAM1 = { x: 0, y: 0, z: 1 };
const section = (id: string, x: number, y: number, w: number, h: number, title: string): Item => ({
  id,
  type: 'area',
  x,
  y,
  w,
  h,
  by: 'you',
  data: { title, stroke: 'grey' },
});

/**
 * D-97: any card docks and is drawn as itself at the window's size. The side handle of a docked window sizes its width
 * (the board's own handle, through the dock hit test); the window follows the pointer at once.
 */
export const DockedCardResize: Story = {
  render: () => (
    <Demo
      dock={{ mode: 'sidebars' }}
      defaultCamera={CAM1}
      make={() => [
        sticky('s1', 80, 80, 'Pick the venue'),
        { ...doc('d', 0, 0, 'Notes'), dock: { side: 'right', col: 0, row: 0, w: 320 } },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const win = await waitFor(() => {
      const w = root.querySelector('[data-jk="docked"][data-id="d"]') as HTMLElement | null;
      expect(w).not.toBeNull();
      return w!;
    });
    // the card itself, not a panel round it
    await expect(win.querySelector('[data-jk="dock-panel"]')).toBeNull();
    await expect(win.querySelector('.jk-dock-card')).not.toBeNull();
    const r = win.getBoundingClientRect();
    const from = { x: r.left + 2, y: r.top + r.height / 2 };
    await press(root, from);
    await waitFor(() => expect(rt!.getState().pressed).toMatchObject({ kind: 'dock', id: 'd', zone: 'w' }));
    await moveTo(root, { x: from.x - 30, y: from.y });
    await moveTo(root, { x: from.x - 60, y: from.y });
    await release(root, { x: from.x - 60, y: from.y });
    await waitFor(() => expect(store!.getItem('d')!.dock!.w).toBe(Math.round(r.width + 60)));
  },
};

/** D-94, D-95: a card held over the dock sits in its slot, small enough to fit with room to spare. */
export const DockSlot: Story = {
  render: () => <Demo dock={{ mode: 'sidebars' }} defaultCamera={CAM1} make={() => [doc('d', 300, 160, 'Roadmap')]} />,
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const r = root.getBoundingClientRect();
    const c = center(itemOf(root, 'd').querySelector('[data-jk-part="header"]') ?? itemOf(root, 'd'));
    let seen = 0;
    await drag(root, c, { x: r.left + 6, y: r.top + r.height / 2 }, 'mouse', 12, () => {
      if (document.documentElement.classList.contains('jk-docking'))
        seen = Number(root.style.getPropertyValue('--jd-dock-s'));
    });
    await expect(seen).toBeGreaterThanOrEqual(0.2);
    await expect(seen).toBeLessThanOrEqual(1);
    await waitFor(() => expect(store!.getItem('d')!.dock?.side).toBe('left'));
  },
};

/** C6, D-96, D-100: a card dropped into a section from outside takes the first free place there; one already inside moves freely. */
export const OrganizeOnDrop: Story = {
  render: () => (
    <Demo
      dock={false}
      defaultCamera={CAM1}
      make={() => [section('sec', 60, 120, 640, 420, 'This week'), sticky('in', 760, 160, 'Book the room')]}
    />
  ),
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const from = center(itemOf(root, 'in'));
    let sectioning = false;
    await drag(root, from, { x: from.x - 360, y: from.y + 180 }, 'mouse', 12, () => {
      sectioning ||= document.documentElement.classList.contains('jk-sectioning');
    });
    await expect(sectioning).toBe(true);
    await waitFor(() => expect(store!.getItem('in')).toMatchObject({ x: 60 + 48, y: 120 + 48 }));
    rt!.select([]);
  },
};

/** D-95, D-97: a note held over a task sits in its step slot; the slot is drawn under it and the steps below part. */
export const StepDropSlot: Story = {
  render: () => (
    <Demo
      dock={false}
      defaultCamera={CAM1}
      make={() => [
        { ...sticky('task', 120, 120, 'Plan the offsite'), w: 160, h: 112 },
        {
          ...sticky('st0', 120, 240, 'Venue'),
          w: 160,
          h: 44,
          parent: { id: 'task', order: 0 },
          data: { text: 'Venue', size: 'small', color: 'butter' },
        },
        sticky('note', 520, 160, 'Catering'),
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const from = center(itemOf(root, 'note'));
    const task = itemOf(root, 'task').getBoundingClientRect();
    let slot = false;
    let stepping = false;
    await drag(root, from, { x: task.left + task.width / 2, y: task.bottom + 10 }, 'mouse', 12, () => {
      slot ||= !!root.querySelector('[data-jk-part="step-slot"] [data-jk="drop-slot"]');
      stepping ||= document.documentElement.classList.contains('jk-stepping');
    });
    await expect(slot).toBe(true);
    await expect(stepping).toBe(true);
    await waitFor(() => expect(store!.getItem('note')!.parent?.id).toBe('task'));
    rt!.select([]);
  },
};

/** D-99: the SectionBar sits above the selected section, at its top middle. */
export const SectionBarAbove: Story = {
  render: () => <Demo dock={false} defaultCamera={CAM1} make={() => [section('sec', 160, 260, 600, 360, 'Launch')]} />,
  play: async ({ canvasElement }) => {
    rt!.select(['sec']);
    const bar = await waitFor(() => {
      const b = document.querySelector('[data-jk="section-bar"]') as HTMLElement | null;
      expect(b).not.toBeNull();
      return b!;
    });
    const s = boardOf(canvasElement).querySelector('[data-jk="board-item"][data-id="sec"]')!.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    await expect(b.bottom).toBeLessThanOrEqual(s.top + 1);
  },
};

/**
 * D-92: the line between two stacked docked windows splits them. Dragged in several moves, the windows end at their
 * start height plus the total move (the split reads the windows once, at the press).
 */
export const DockSeamSplit: Story = {
  render: () => (
    <Demo
      dock={{ mode: 'sidebars' }}
      defaultCamera={CAM1}
      make={() => [
        { ...doc('top', 0, 0, 'Notes'), dock: { side: 'right', col: 0, row: 0, w: 320 } },
        { ...doc('bottom', 0, 0, 'Agenda'), dock: { side: 'right', col: 0, row: 1, w: 320 } },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const root = boardOf(canvasElement);
    const win = (id: string) => root.querySelector(`[data-jk="docked"][data-id="${id}"]`) as HTMLElement | null;
    // the windows sit where the dock layout puts them
    await waitFor(() => {
      const r = win('top')?.getBoundingClientRect();
      const want = rt!.dockRects!()['top'];
      expect(
        r &&
          want &&
          Math.abs(r.height - want.h) < 1 &&
          Math.abs(r.left - root.getBoundingClientRect().left - want.x) < 1,
      ).toBe(true);
    });
    const a = win('top')!.getBoundingClientRect();
    const b = win('bottom')!.getBoundingClientRect();
    const from = { x: a.left + a.width / 2, y: (a.bottom + b.top) / 2 };
    await press(root, from);
    await waitFor(() => expect(rt!.getState().pressed).toMatchObject({ kind: 'dock', id: 'top', zone: 's' }));
    for (const dy of [6, 12, 18, 24, 30]) {
      await moveTo(root, { x: from.x, y: from.y + dy });
      await frame(); // the dock layer has drawn the preview: the windows have their new size
    }
    await expect(Math.round(win('top')!.getBoundingClientRect().height)).toBe(Math.round(a.height + 30));
    await release(root, { x: from.x, y: from.y + 30 });
    await waitFor(() => expect(store!.getItem('top')!.dock!.h).toBe(Math.round(a.height + 30)));
    await expect(store!.getItem('bottom')!.dock!.h).toBe(Math.round(b.height - 30));
  },
};
