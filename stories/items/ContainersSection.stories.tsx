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
          'Section (items/Area.jsx): chips at constant screen size above the box, a 1.5 px inset stroke at any zoom.',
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
export const DragOver: Story = {
  render: () => (
    <MiniBoard items={[area('a', 0, 0)]} intent={{ kind: 'drop', targetId: 'a', preview: { tone: 'accept' } }} />
  ),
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
