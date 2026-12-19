import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { WidgetHost, emptyData, fixtureData } from './_data';

const KIND = 'checklist' as const;

const meta = {
  title: 'Widgets/Data/Checklist',
  parameters: {
    docs: {
      description: {
        component:
          'The checklist data widget in its CardFrame, rendered from its board declaration with mockApi. Source: jody-app widgets/renderers (Checklist).',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Filled: Story = { render: () => <WidgetHost kind={KIND} data={fixtureData(KIND)} /> };
export const Narrow: Story = {
  render: () => <WidgetHost kind={KIND} data={fixtureData(KIND)} width={220} height={340} />,
};
export const Empty: Story = { render: () => <WidgetHost kind={KIND} data={emptyData(KIND)} /> };
export const Loading: Story = {
  render: () => <WidgetHost kind={KIND} data={{ ...fixtureData(KIND), status: undefined, data: undefined }} />,
};
export const Error: Story = {
  render: () => <WidgetHost kind={KIND} data={{ ...fixtureData(KIND), status: 'error', data: undefined }} />,
};
export const EmptyStatus: Story = {
  name: 'Empty (status)',
  render: () => <WidgetHost kind={KIND} data={{ ...fixtureData(KIND), status: 'empty' }} width={220} />,
};
export const Dark: Story = {
  render: () => <WidgetHost kind={KIND} data={fixtureData(KIND)} />,
  globals: { theme: 'dark' },
};
export const Folded: Story = { render: () => <WidgetHost kind={KIND} data={fixtureData(KIND)} folded /> };

export const ToggleRow: Story = {
  render: () => <WidgetHost kind={KIND} data={fixtureData(KIND)} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const box = c.getAllByRole('checkbox')[0]!;
    const before = box.getAttribute('aria-checked');
    await userEvent.click(box);
    await expect(c.getAllByRole('checkbox')[0]).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
  },
};

export const RenameTitle: Story = {
  render: () => <WidgetHost kind={KIND} data={fixtureData(KIND)} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'This week' }));
    const input = c.getByRole('textbox', { name: 'Rename This week' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Today{Enter}');
    await expect(c.getByRole('region', { name: 'Today' })).toBeInTheDocument();
  },
};
