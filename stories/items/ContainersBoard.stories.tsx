import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Item } from '../../src/board/core/types';
import { areaWidget, frameWidget, linksetWidget } from 'jody-kit/items';
import { MiniBoard, demoServices } from './ContainersHarness';

/** The reference composition: Kanban, an empty Links card and Section 1, as in the app at 45% zoom. */
const items = (): Item[] => {
  const k = frameWidget.sample(1, { x: 0, y: 0 }, 'kanban').slice(0, 1);
  const l = linksetWidget.sample(1, { x: 0, y: 597 }, 'links').slice(0, 1);
  const s = areaWidget.sample(1, { x: 1030, y: 615 }, 'section').slice(0, 1);
  return [...k, ...l, ...s];
};

// Label pills, the drop pill, the today marker and the Jody tag keep the app's colours (white on core TEMPLATES tints,
// --acc, reds.today, matrixTags) and archived cards keep the app's fade; only color-contrast is relaxed, on these stories.
const CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Items/Containers/Board',
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: 'Containers together on a board, to compare with the app.' } },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Reference: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={items()} zoom={0.45} pad={24} services={demoServices()} />,
};
export const ReferenceDark: Story = { ...Reference, globals: { theme: 'dark' } };
export const FullSize: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={items()} zoom={1} pad={60} services={demoServices()} />,
};
