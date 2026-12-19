import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { WidgetHost, emptyData, fixtureData } from './_data';

const KIND = 'files' as const;

const meta = {
  title: 'Widgets/Data/Files',
  parameters: {
    docs: {
      description: {
        component:
          'The files data widget in its CardFrame, rendered from its board declaration with mockApi. Source: jody-app widgets/renderers (FilesWidget).',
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

export const Gallery: Story = {
  render: () => <WidgetHost kind={KIND} data={{ ...fixtureData(KIND), view: 'gallery' }} height={420} />,
};
export const Compact: Story = {
  render: () => <WidgetHost kind={KIND} data={{ ...fixtureData(KIND), view: 'compact' }} />,
};

export const SwitchView: Story = {
  render: () => <WidgetHost kind={KIND} data={fixtureData(KIND)} height={420} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('radio', { name: 'Gallery: big pictures' }));
    await expect(c.getByRole('radio', { name: 'Gallery: big pictures' })).toHaveAttribute('aria-checked', 'true');
    await expect(canvasElement.querySelector('[data-jk="widget-files"]')).toHaveAttribute('data-view', 'gallery');
  },
};
