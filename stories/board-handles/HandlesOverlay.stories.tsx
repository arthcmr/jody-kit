import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { CURSOR_GLYPH_NAMES } from 'jody-kit/icons';
import { buildGlyph, glyphLook, RZ, type GlyphSpec } from 'jody-kit/board/handles';
import { DEFAULT_SETTINGS } from 'jody-kit/board/core';
import { Gallery, StoryBoard } from './StoryBoard';
import {
  bandTile,
  cornerSetTile,
  dockTile,
  dropTile,
  groupHoverTile,
  guidesTile,
  heldTile,
  hoverTile,
  interactiveTile,
  joinTile,
  nestTile,
  resizingTile,
  rotateTile,
  seamTile,
  selectionTile,
  tabTile,
  touchTile,
  unlinkTile,
} from './fixtures';

const meta: Meta = {
  title: 'Board/Handles',
  parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj;

const zones = ['n', 'e', 's', 'w', 'nw', 'ne', 'sw', 'se', 'body'] as const;

/** Hover on each side, each corner and the body (zoom 0.9 shows as 100%: no grey corners on plain hover, D-91). */
export const HoverZones: Story = {
  render: () => <Gallery cols={3} tiles={zones.map((z) => ({ label: `Hover ${z}`, spec: hoverTile(z) }))} />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-jk="handles"]').length).toBe(9));
    const arcs = Array.from(canvasElement.querySelectorAll('[data-jk-part="arc"]')).filter((e) => e.getAttribute('d'));
    const lines = Array.from(canvasElement.querySelectorAll('[data-jk-part="line"]')).filter((e) =>
      e.getAttribute('d'),
    );
    await expect(arcs.length).toBe(4);
    await expect(lines.length).toBe(4);
  },
};

/** Hover at 60% zoom or less: grey corners on the hovered card; a linked group shows one set round the whole row. */
export const GreyCorners: Story = {
  render: () => (
    <Gallery
      cols={2}
      tiles={[
        { label: 'Body hover at zoom 0.4 (shown 63%)', spec: hoverTile('body', 0.4, [300, 200]) },
        { label: 'Body hover at zoom 0.3 (shown 50%)', spec: hoverTile('body', 0.3, [400, 260]) },
        { label: 'Corner hover at zoom 0.3', spec: hoverTile('se', 0.3, [400, 260]) },
        { label: 'Linked group of 3, hover', spec: groupHoverTile() },
      ]}
    />
  ),
};

/** Press and hold: corners squeeze onto the card and turn blue (squeeze), or draw in on it (draw). */
export const Held: Story = {
  render: () => (
    <Gallery
      cols={4}
      tiles={[
        { label: 'Squeeze 0', spec: heldTile(0.001, 'squeeze') },
        { label: 'Squeeze 0.35', spec: heldTile(0.35, 'squeeze') },
        { label: 'Squeeze 0.7', spec: heldTile(0.7, 'squeeze') },
        { label: 'Squeeze 1', spec: heldTile(1, 'squeeze') },
        { label: 'Draw 0.25', spec: heldTile(0.25, 'draw') },
        { label: 'Draw 0.6', spec: heldTile(0.6, 'draw') },
        { label: 'Draw 1', spec: heldTile(1, 'draw') },
        { label: 'Linked pair held', spec: heldTile(1, 'squeeze', true) },
        { label: 'Resizing from se', spec: resizingTile() },
      ]}
    />
  ),
};

/** Selected rings: single, multi, a linked group of 3 (one ring), rotated 20 deg, a docked window, a dock stack. */
export const Selection: Story = {
  render: () => (
    <Gallery
      cols={3}
      tiles={(['single', 'multi', 'linked', 'rotated', 'docked', 'dock-stack'] as const).map((k) => ({
        label: `Selected: ${k}`,
        spec: selectionTile(k),
      }))}
    />
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelectorAll('[data-jk-part="ring"]').length).toBe(1 + 2 + 1 + 1 + 1 + 1),
    );
  },
};

/** The four corner sets (small/folded, mid, big, sticky) by card size and zoom, grey corners forced on. */
export const CornerSets: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 24 }}>
      {[0.4, 0.9, 1.35].map((z) => (
        <Gallery
          key={z}
          cols={5}
          tiles={[
            ...[60, 160, 320, 600].map((s) => ({ label: `${s} at ${z}`, spec: cornerSetTile(s, z) })),
            { label: `sticky 160 at ${z}`, spec: cornerSetTile(160, z, 'sticky') },
          ]}
        />
      ))}
    </div>
  ),
};

/** jody-app's drop pill is white on the accent (decorative, inside the aria-hidden overlay). */
const PILL_CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

/** Intent previews: join on each side, dock, drop with a label, nest, tab, unlink. */
export const Intents: Story = {
  parameters: PILL_CONTRAST_KNOWN,
  render: () => (
    <Gallery
      cols={3}
      tiles={[
        ...(['e', 'w', 's', 'n'] as const).map((s) => ({ label: `Join ${s}`, spec: joinTile(s) })),
        { label: 'Dock left', spec: dockTile() },
        { label: 'Drop with label', spec: dropTile() },
        { label: 'Nest', spec: nestTile() },
        { label: 'Tab', spec: tabTile() },
        { label: 'Unlink', spec: unlinkTile() },
      ]}
    />
  ),
};

/** Seams between linked cards: the seam handle on hover, Cmd over a card (broken-link pills), Cmd on the seam (lock). */
export const Seams: Story = {
  render: () => (
    <Gallery
      cols={1}
      tiles={[
        { label: 'Seam hover', spec: seamTile('hover') },
        { label: 'Cmd over a linked card', spec: seamTile('cmd') },
        { label: 'Cmd on a seam', spec: seamTile('cmd-seam') },
      ]}
    />
  ),
};

/** Guides, the marquee band, touch handles and the rotate zone (trigger areas on). */
export const GuidesBandTouch: Story = {
  render: () => (
    <Gallery
      cols={2}
      tiles={[
        { label: 'Alignment guides', spec: guidesTile() },
        { label: 'Marquee band', spec: bandTile() },
        { label: 'Touch: large handles on the selection', spec: touchTile() },
        { label: 'Rotate zone (trigger areas on)', spec: rotateTile() },
      ]}
    />
  ),
};

const glyphImg = (spec: GlyphSpec) => {
  const L = glyphLook(spec[0].startsWith('text') ? 'text' : 'arrow', DEFAULT_SETTINGS.look);
  const g = buildGlyph(spec[0], L, spec[1], spec[2], 1);
  return `data:image/svg+xml,${encodeURIComponent(g.svg)}`;
};

/** Every cursor glyph, and the resize arrows per zone, turned 0 and 20 degrees. */
export const CursorSheet: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 20, color: 'rgb(var(--ink))', fontSize: 11 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 72px)', gap: 10 }}>
        {CURSOR_GLYPH_NAMES.map((n) => (
          <figure
            key={n}
            style={{
              margin: 0,
              display: 'grid',
              justifyItems: 'center',
              gap: 4,
              padding: 8,
              borderRadius: 10,
              background: 'white',
            }}
          >
            <img alt={n} src={glyphImg([n, 0, 0])} />
            <figcaption style={{ color: 'rgb(0 0 0 / 0.6)' }}>{n}</figcaption>
          </figure>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 72px)', gap: 10 }}>
        {[0, 20].flatMap((rot) =>
          Object.entries(RZ.both).map(([zone, s]) => (
            <figure
              key={zone + rot}
              style={{
                margin: 0,
                display: 'grid',
                justifyItems: 'center',
                gap: 4,
                padding: 8,
                borderRadius: 10,
                background: 'white',
              }}
            >
              <img alt={`${zone} ${rot}`} src={glyphImg([s[0], s[1] + rot, s[2]])} />
              <figcaption style={{ color: 'rgb(0 0 0 / 0.6)' }}>
                {zone} {rot} deg
              </figcaption>
            </figure>
          )),
        )}
      </div>
    </div>
  ),
};

/** The same gallery in dark mode. */
export const Dark: Story = {
  globals: { theme: 'dark' },
  render: () => (
    <Gallery
      cols={3}
      tiles={[
        { label: 'Hover corner', spec: hoverTile('ne') },
        { label: 'Hover edge', spec: hoverTile('e') },
        { label: 'Grey corners at 0.3', spec: hoverTile('body', 0.3, [400, 260]) },
        { label: 'Held', spec: heldTile(0.6, 'squeeze') },
        { label: 'Selected group', spec: selectionTile('linked') },
        { label: 'Join e', spec: joinTile('e') },
      ]}
    />
  ),
};

interface PlaygroundArgs {
  zone: (typeof zones)[number];
  zoom: number;
  size: number;
}

/** One card: pick the hovered zone, the zoom and the card size. */
export const Playground: StoryObj<PlaygroundArgs> = {
  args: { zone: 'ne', zoom: 0.9, size: 200 },
  argTypes: {
    zone: { control: 'select', options: zones },
    zoom: { control: { type: 'range', min: 0.2, max: 1.35, step: 0.05 } },
    size: { control: { type: 'range', min: 40, max: 600, step: 10 } },
  },
  render: (a) => (
    <StoryBoard
      key={`${a.zone}${a.zoom}${a.size}`}
      spec={hoverTile(a.zone, a.zoom, [a.size * 1.3, a.size])}
      label={`${a.zone} at ${a.zoom}`}
    />
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('ne at 0.9')).toBeInTheDocument();
  },
};

/** Pointer helper: dispatches a pointer event at board-root px (x, y). */
function pointer(board: HTMLElement, type: string, x: number, y: number, init: PointerEventInit = {}) {
  const r = board.getBoundingClientRect();
  board.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
      clientX: r.left + x,
      clientY: r.top + y,
      ...init,
    }),
  );
}
const part = (root: HTMLElement, name: string) =>
  Array.from(root.querySelectorAll<SVGElement | HTMLElement>(`[data-jk-part="${name}"]`));
const drawn = (root: HTMLElement, name: string) => part(root, name).filter((e) => (e.getAttribute('d') ?? 'x') !== '');

/**
 * A live board: hover an edge or a corner, press and hold a card, drag it, resize from a corner, hold Cmd over the
 * linked pair. The fake runtime runs a small pointer session (testing/driver.ts) in place of the board's.
 */
export const Interactive: Story = {
  render: () => (
    <StoryBoard
      spec={interactiveTile()}
      label="Hover, click, drag and resize the cards; hold Cmd over the linked pair"
    />
  ),
  play: async ({ canvasElement, step }) => {
    const c = within(canvasElement);
    const board = await c.findByTestId('board');
    await waitFor(() => expect(board.querySelector('[data-jk="handles"]')).not.toBeNull());
    // card a: world (0,0 200x140) at camera (260, 40, 0.9): screen 260..440 x 40..166
    await step('hover the east edge: the edge line and the resize cursor', async () => {
      pointer(board, 'pointermove', 446, 103, { buttons: 0 });
      await waitFor(() => expect(drawn(board, 'line').length).toBe(1));
      await expect(board.getAttribute('data-jk-cursor-name')).toBe('resize');
    });
    await step('hover the south-east corner: the corner curve', async () => {
      pointer(board, 'pointermove', 446, 172, { buttons: 0 });
      await waitFor(() => expect(drawn(board, 'arc').length).toBe(1));
      await expect(drawn(board, 'line').length).toBe(0);
    });
    await step('hover the body: the open hand, no handles', async () => {
      pointer(board, 'pointermove', 340, 100, { buttons: 0 });
      await waitFor(() => expect(board.getAttribute('data-jk-cursor-name')).toBe('open'));
      await expect(drawn(board, 'arc').length).toBe(0);
    });
    await step('press: the card is held (blue corners on it), no ring while held', async () => {
      pointer(board, 'pointerdown', 340, 100);
      await waitFor(() => expect(board.querySelector('[data-jk-part="corners"][data-held]')).not.toBeNull());
      await expect(part(board, 'ring').length).toBe(0);
      await expect(board.getAttribute('data-jk-cursor-name')).toBe('grab');
    });
    await step('drag 45 px right and let go: the card moves and shows its selected ring', async () => {
      pointer(board, 'pointermove', 362, 100);
      pointer(board, 'pointermove', 385, 100);
      pointer(board, 'pointerup', 385, 100);
      await waitFor(() => expect(part(board, 'ring').length).toBe(1));
      const el = board.querySelector<HTMLElement>('[data-jk="board-item"][data-id="a"]')!;
      await expect(el.style.left).toBe('50px');
    });
    await step('resize from the south-east corner: grey corners elsewhere, no squeeze', async () => {
      // a is now at world x 50: screen 305..485 x 40..166
      pointer(board, 'pointermove', 491, 172, { buttons: 0 });
      pointer(board, 'pointerdown', 491, 172);
      pointer(board, 'pointermove', 527, 199);
      await waitFor(() => expect(drawn(board, 'arc').length).toBe(1));
      await expect(board.querySelector('[data-jk-part="corners"][data-held]')).toBeNull();
      pointer(board, 'pointerup', 527, 199);
      const el = board.querySelector<HTMLElement>('[data-jk="board-item"][data-id="a"]')!;
      await waitFor(() => expect(el.style.width).toBe('240px'));
    });
    await step('Cmd over the linked pair: the seam shows the broken-link pill', async () => {
      // b: world 0,200 160x120 -> screen 260..404 x 220..328
      pointer(board, 'pointermove', 320, 280, { buttons: 0 });
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Meta', code: 'MetaLeft', metaKey: true }));
      await waitFor(() => expect(part(board, 'pill').length).toBe(1));
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Meta', code: 'MetaLeft', metaKey: false }));
      await waitFor(() => expect(part(board, 'pill').length).toBe(0));
    });
    await step('Escape clears the selection', async () => {
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(part(board, 'ring').length).toBe(0));
    });
  },
};
