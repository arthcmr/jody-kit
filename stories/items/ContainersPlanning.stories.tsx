import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import type { Item } from '../../src/board/core/types';
import { archiveWidget, calendarWidget, matrixWidget, sampleCalendar } from 'jody-kit/items';
import { MiniBoard } from './ContainersHarness';

// Label pills, the drop pill, the today marker and the Jody tag keep the app's colours (white on core TEMPLATES tints,
// --acc, reds.today, matrixTags) and archived cards keep the app's fade; only color-contrast is relaxed, on these stories.
const CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Items/Containers/Planning',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: 'Calendar (Year, Month, Week and Day views), the planning Matrix and the Archive zone.',
      },
    },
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

/** A calendar on `view` and `day` with synthetic notes on the days it shows (in the Year view they wait, with their dates). */
const calendarOn = (view: 'year' | 'month' | 'week' | 'day', day: string, n = 5): Item[] => {
  const base = calendarWidget.sample(1, { x: 0, y: 0 }, 'cal')[0]!;
  return sampleCalendar({ ...base, data: { ...base.data, view, day, month: day.slice(0, 7) } }, 3, n);
};
export const CalendarYear: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={calendarOn('year', '2026-01-14', 9)} zoom={0.6} />,
};
export const CalendarYearDark: Story = { ...CalendarYear, globals: { theme: 'dark' } };
export const CalendarWeek: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={calendarOn('week', '2026-01-14', 4)} zoom={0.6} />,
};
export const CalendarWeekDark: Story = { ...CalendarWeek, globals: { theme: 'dark' } };
export const CalendarDay: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={calendarOn('day', '2026-01-14', 3)} zoom={0.6} />,
};
export const CalendarDayDark: Story = { ...CalendarDay, globals: { theme: 'dark' } };
/** A small calendar: the Year view's months share the box instead of overlapping. */
export const CalendarYearSmall: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => (
    <MiniBoard
      items={calendarOn('year', '2026-01-14', 6).map((c) => (c.type === 'calendar' ? { ...c, w: 840, h: 620 } : c))}
      zoom={0.8}
    />
  ),
};
export const CalendarSwitchView: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => <MiniBoard items={calendarWidget.sample(2, { x: 0, y: 0 }, 'cal')} zoom={0.6} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('radio', { name: 'Week' }));
    await expect(canvasElement.querySelector('[data-jk="calendar"]')?.getAttribute('data-view')).toBe('week');
    await userEvent.click(c.getByRole('button', { name: 'Next week' }));
    await userEvent.click(c.getByRole('radio', { name: 'Year' }));
    await expect(canvasElement.querySelectorAll('[data-jk-part="month-card"]')).toHaveLength(12);
    await userEvent.click(c.getByRole('button', { name: 'March' }));
    await expect(canvasElement.querySelector('[data-jk="calendar"]')?.getAttribute('data-month')).toBe('2026-03');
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
