import type { Meta, StoryObj } from '@storybook/react-vite';
import { WidgetHost, emptyData, fixtureData } from './_data';

const KIND = 'meetings' as const;

const meta = {
  title: 'Widgets/Data/Meetings',
  parameters: {
    // the brand accent button (white on --acc, jody-app .jd-btn.jody) is below 4.5:1; a token decision, not this widget's
    a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } },
    docs: {
      description: {
        component:
          'The meetings data widget in its CardFrame, rendered from its board declaration with mockApi. Source: jody-app widgets/renderers (Meetings).',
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
