import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { archiveWidget, calendarWidget, matrixWidget } from 'jody-kit/items';
import { MiniBoard } from './ContainersHarness';

// Label pills, the drop pill, the today marker and the Jody tag keep the app's colours (white on core TEMPLATES tints,
// --acc, reds.today, matrixTags) and archived cards keep the app's fade; only color-contrast is relaxed, on these stories.
const CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Items/Containers/Planning',
  parameters: {
    layout: 'padded',
    docs: { description: { component: 'Calendar (month view), the planning Matrix and the Archive zone.' } },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const CalendarEmpty: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={calendarWidget.sample(1, { x: 0, y: 0 }, 'cal').slice(0, 1)} zoom={0.6} />,
};
export const CalendarWithEvents: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={calendarWidget.sample(2, { x: 0, y: 0 }, 'cal')} zoom={0.6} />,
};
export const CalendarSmall: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => (
    <MiniBoard
      items={calendarWidget
        .sample(2, { x: 0, y: 0 }, 'cal')
        .slice(0, 1)
        .map((c) => ({ ...c, w: 840, h: 620 }))}
      zoom={0.8}
    />
  ),
};
export const CalendarDark: Story = { ...CalendarWithEvents, globals: { theme: 'dark' } };
export const CalendarDropDay: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => (
    <MiniBoard
      items={calendarWidget.sample(1, { x: 0, y: 0 }, 'cal').slice(0, 1)}
      zoom={0.6}
      intent={{ kind: 'drop', targetId: 'cal', preview: { slot: '2026-01-21' } }}
    />
  ),
};
export const CalendarNavigate: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={calendarWidget.sample(2, { x: 0, y: 0 }, 'cal')} zoom={0.6} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Next month' }));
    await expect(canvasElement.querySelector('[data-jk="calendar"]')?.getAttribute('data-month')).toBe('2026-02');
  },
};

export const MatrixEmpty: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={matrixWidget.sample(1, { x: 0, y: 0 }, 'm').slice(0, 1)} zoom={0.55} />,
};
export const MatrixWithCards: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={matrixWidget.sample(1, { x: 0, y: 0 }, 'm')} zoom={0.55} />,
};
export const MatrixDropNow: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => (
    <MiniBoard
      items={matrixWidget.sample(1, { x: 0, y: 0 }, 'm')}
      zoom={0.55}
      intent={{ kind: 'drop', targetId: 'm', preview: { slot: 'now' } }}
    />
  ),
};
export const MatrixDark: Story = { ...MatrixWithCards, globals: { theme: 'dark' } };

export const ArchiveEmpty: Story = {
  render: () => <MiniBoard items={archiveWidget.sample(1, { x: 0, y: 0 }, 'a').slice(0, 1)} zoom={0.6} />,
};
export const ArchiveWithThings: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={archiveWidget.sample(1, { x: 0, y: 0 }, 'a')} zoom={0.6} />,
};
export const ArchiveDragOver: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => (
    <MiniBoard
      items={archiveWidget.sample(1, { x: 0, y: 0 }, 'a')}
      zoom={0.6}
      intent={{ kind: 'drop', targetId: 'a', preview: { tone: 'accept' } }}
    />
  ),
};
export const ArchiveDark: Story = { ...ArchiveWithThings, globals: { theme: 'dark' } };
