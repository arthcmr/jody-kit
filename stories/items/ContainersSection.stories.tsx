import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import type { Item } from '../../src/board/core/types';
import { SECTION_STROKES } from '../../src/tokens/colors';
import { SectionBar, areaWidget, sectionWidget, type SectionData } from 'jody-kit/items';
import { MiniBoard } from './ContainersHarness';

const area = (id: string, x: number, y: number, data: Partial<SectionData> = {}, extra: Partial<Item> = {}): Item => ({
  ...areaWidget.sample(1, { x, y }, id)[0]!,
  w: 420,
  h: 260,
  data: { title: 'Section 1', stroke: 'grey', ...data },
  ...extra,
});

const meta = {
  title: 'Items/Containers/Section',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Section (items/Area.jsx): chips centred above the box at constant screen size and at every zoom (D-99), a grab strip with a grip along the top (D-104, D-113, D-121), a 1.5 px inset stroke at any zoom (none while selected or held over, D-96).',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { render: () => <MiniBoard items={[{ ...area('s', 0, 0), w: 960, h: 640 }]} zoom={0.6} /> };
export const WithNotes: Story = {
  render: () => <MiniBoard items={areaWidget.sample(2, { x: 0, y: 0 }, 's')} zoom={0.8} />,
};
export const EachTint: Story = {
  render: () => (
    <MiniBoard
      items={Object.keys(SECTION_STROKES).map((k, i) =>
        area(`s-${k}`, (i % 3) * 480, Math.floor(i / 3) * 340, { title: k, stroke: k }),
      )}
      zoom={0.7}
    />
  ),
};
export const EachTintDark: Story = { ...EachTint, globals: { theme: 'dark' } };
export const BrainAndLocked: Story = {
  render: () => (
    <MiniBoard items={[area('a', 0, 0, { title: 'Research', brain: true, stroke: 'purple' }, { locked: true })]} />
  ),
};
export const ZoomedOut: Story = {
  render: () => (
    <MiniBoard items={[area('a', 0, 0, { title: 'A long section name that gets cut', stroke: 'blue' })]} zoom={0.4} />
  ),
};
/** D-96: held over it, the section shows the connect look (dashed blue outline, soft glow, the join slot's gradient) and no stroke. */
export const DragOver: Story = {
  render: () => (
    <MiniBoard items={[area('a', 0, 0)]} intent={{ kind: 'drop', targetId: 'a', preview: { tone: 'accept' } }} />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.jk-section-over')).not.toBeNull();
  },
};
/** D-99: at 25% the name is still centred above the section, never inside it; the grip is hidden below 59%. */
export const ZoomedOutChipsAbove: Story = {
  render: () => <MiniBoard items={[area('a', 0, 0, { title: 'Roadmap', stroke: 'green' })]} zoom={0.25} pad={72} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-grip-strip]')).toBeNull();
    await expect(canvasElement.querySelector('[data-inside]')).toBeNull();
  },
};
/** D-121: a selected section shows its grip (two lines, 26 long, 20 from the left, 16 from the top) in the 40 px strip along the top. */
export const GripSelected: Story = {
  render: () => <MiniBoard items={[area('a', 0, 0)]} selected={['a']} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-grip-strip]')).not.toBeNull();
    await expect(canvasElement.querySelectorAll('[data-jk-part="grip"] path')).toHaveLength(2);
  },
};
/** D-121: on a white fill the grip is the neutral grey, and it shows with the section selected or not. */
export const GripOnWhite: Story = {
  render: () => (
    <MiniBoard
      items={[
        area('a', 0, 0, { title: 'Plain', fill: '#FFFFFF' }),
        area('b', 460, 0, { title: 'Picked', fill: '#FFFFFF' }),
      ]}
      selected={['b']}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-jk-part="grip"]').length).toBeGreaterThan(0);
  },
};
/** D-113: on a coloured fill the grip is the same hue, 35% darker; on a dark fill, lighter. */
export const GripOnColour: Story = {
  render: () => (
    <MiniBoard
      items={[
        area('a', 0, 0, { title: 'Warm', fill: '#FCEDC2', stroke: 'orange' }),
        area('b', 460, 0, { title: 'Night', fill: '#1E1E1E', stroke: 'blue' }),
      ]}
      selected={['a', 'b']}
    />
  ),
};
/** D-121: every grip value may be 0; here the follow is 0, so the grip keeps its screen size at any zoom. */
export const GripLookFromBoard: Story = {
  render: () => (
    <MiniBoard
      items={[area('a', 0, 0)]}
      selected={['a']}
      zoom={0.8}
      look={{ gripLines: 3, gripLen: 40, gripGap: 6, gripFollow: 0, gripX: 0, gripOp: 60 }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-jk-part="grip"] path')).toHaveLength(3);
  },
};
export const Rename: Story = {
  render: () => <MiniBoard items={[area('a', 0, 0)]} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.dblClick(c.getByText('Section 1'));
    const input = c.getByRole('textbox', { name: 'Section name' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Launch{Enter}');
    await expect(c.getByText('Launch')).toBeInTheDocument();
  },
};
export const TaskSection: Story = {
  render: () => <MiniBoard items={sectionWidget.sample(1, { x: 0, y: 0 }, 't')} pad={60} />,
};
export const TaskSectionDone: Story = {
  render: () => (
    <MiniBoard
      items={sectionWidget
        .sample(1, { x: 0, y: 0 }, 't')
        .map((o, i) => (i ? o : { ...o, data: { ...o.data, stage: 'done' } }))}
      pad={60}
    />
  ),
};

/** D-99: the bar sits above the section and is pinned under the top bar when the section's top is off screen. */
export const BarPinned: Story = {
  render: () => (
    <div style={{ height: 240 }}>
      <SectionBar value={{ stroke: 'blue' }} onChange={() => {}} anchor={{ x: 480, y: -200 }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('toolbar')).toHaveStyle({ top: '72px' });
  },
};

function BarDemo() {
  const [v, setV] = useState<Partial<SectionData> & { locked?: boolean }>({ stroke: 'blue', fill: '#FFFFFF' });
  return (
    <div style={{ height: 260 }}>
      <SectionBar
        value={v}
        locked={v.locked}
        onChange={(p) => setV((o) => ({ ...o, ...p }))}
        onRename={() => {}}
        onTidy={() => {}}
        onAskJody={() => {}}
        onDelete={() => {}}
      />
    </div>
  );
}
export const Bar: Story = { render: () => <BarDemo /> };
export const BarStrokeOpen: Story = {
  render: () => <BarDemo />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Stroke colour' }));
    await expect(within(canvasElement).getByRole('radiogroup', { name: 'Stroke colour' })).toBeInTheDocument();
  },
};
