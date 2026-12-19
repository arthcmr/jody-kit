import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import type { Item } from '../../src/board/core/types';
import { cellRect, frameModelOf } from '../../src/board/core/layout/cells';
import { frameWidget, templateItem } from 'jody-kit/items';
import { MiniBoard } from './ContainersHarness';

const one = (id: string, w?: number): Item[] => {
  const it = { ...templateItem(id, { x: 0, y: 0 })!, id: `f-${id}`, born: 0 } as Item;
  return [w ? { ...it, w } : it];
};

// Label pills, the drop pill, the today marker and the Jody tag keep the app's colours (white on core TEMPLATES tints,
// --acc, reds.today, matrixTags) and archived cards keep the app's fade; only color-contrast is relaxed, on these stories.
const CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Items/Containers/Frame',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Kanban and the template frames (items/Frame.jsx). Cards are placeholders placed by core layoutCell.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const KanbanEmpty: Story = { parameters: CONTRAST_KNOWN, render: () => <MiniBoard items={one('kanban')} /> };
export const KanbanWithCards: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={frameWidget.sample(3, { x: 0, y: 0 }, 'f')} />,
};
export const KanbanNarrow: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => (
    <MiniBoard
      items={frameWidget.sample(4, { x: 0, y: 0 }, 'f').map((o, i) => (i === 0 ? { ...o, w: 900, h: 620 } : o))}
    />
  ),
};
export const KanbanDark: Story = { ...KanbanWithCards, globals: { theme: 'dark' } };

/** A card dragged over Doing: 16% tint, solid stroke, ring and the pill. */
export const DropInDoing: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => {
    const items = frameWidget.sample(3, { x: 0, y: 0 }, 'f');
    const f = items[0]!;
    return (
      <MiniBoard
        items={items}
        intent={{
          kind: 'drop',
          targetId: f.id,
          preview: { slot: 1, rect: cellRect(f, frameModelOf(f), 1)!, label: 'Drop in Doing' },
        }}
      />
    );
  },
};
export const DropToMarkDone: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => {
    const items = one('kanban');
    return (
      <MiniBoard items={items} intent={{ kind: 'drop', targetId: items[0]!.id, preview: { slot: 2, tone: 'done' } }} />
    );
  },
};

/** JK-33: rename a column on its label, add one with the "+" at the right edge. */
export const EditColumns: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={one('kanban')} selected={['f-kanban']} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.dblClick(c.getByRole('button', { name: 'Doing' }));
    const input = c.getByRole('textbox', { name: 'Column name' });
    await userEvent.clear(input);
    await userEvent.type(input, 'In review{Enter}');
    await expect(c.getByRole('button', { name: 'In review' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Add a column' }));
    await expect(canvasElement.querySelectorAll('[data-jk-part="cell"]')).toHaveLength(4);
    await userEvent.keyboard('Blocked{Enter}');
    await expect(c.getByRole('button', { name: 'Blocked' })).toBeInTheDocument();
  },
};
/** The column menu: rename, Done column, add left or right, remove. */
export const ColumnMenu: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={frameWidget.sample(5, { x: 0, y: 0 }, 'f')} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Done options' }));
    await userEvent.click(await within(document.body).findByRole('menuitem', { name: 'Remove column' }));
    await expect(canvasElement.querySelectorAll('[data-jk-part="cell"]')).toHaveLength(2);
  },
};

export const OneThreeFive: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={one('one-three-five')} />,
};
export const IvyLee: Story = { render: () => <MiniBoard items={one('ivy-lee')} zoom={0.6} /> };
export const Frog: Story = { parameters: CONTRAST_KNOWN, render: () => <MiniBoard items={one('frog')} /> };
export const ImpactEffort: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={one('impact-effort')} />,
};
export const MoSCoW: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={one('moscow')} zoom={0.7} />,
};
export const TimeBlocking: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={one('time-blocks')} />,
};
export const WeeklyReview: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={one('weekly-review')} />,
};
export const OKRs: Story = { parameters: CONTRAST_KNOWN, render: () => <MiniBoard items={one('okrs')} /> };
export const DailyStandup: Story = { parameters: CONTRAST_KNOWN, render: () => <MiniBoard items={one('standup')} /> };
export const Retro: Story = { parameters: CONTRAST_KNOWN, render: () => <MiniBoard items={one('retro')} /> };
export const SWOT: Story = { parameters: CONTRAST_KNOWN, render: () => <MiniBoard items={one('swot')} /> };
export const DecisionLog: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={one('decision')} zoom={0.7} />,
};
