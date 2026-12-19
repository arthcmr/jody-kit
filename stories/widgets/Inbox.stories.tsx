import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Inbox } from '../../src/widgets/data/Inbox';
import { inboxAccountsSample } from '../../src/widgets/data/samples';
import { WidgetHost, emptyData, fixtureData } from './_data';

const KIND = 'inbox' as const;

const meta = {
  title: 'Widgets/Data/Inbox',
  parameters: {
    docs: {
      description: {
        component:
          'The inbox data widget in its CardFrame, rendered from its board declaration with mockApi. Source: jody-app widgets/renderers (Inbox).',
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

const ACC = inboxAccountsSample(3, Date.UTC(2026, 0, 15, 17, 41));
const NOW = Date.UTC(2026, 0, 15, 17, 41);
const tabbed = (width: number) => (
  <div
    style={{ width }}
    className="rounded-[24px] border border-[color:var(--pline)] bg-[color:var(--panel)] pb-2 pt-3"
  >
    <Inbox
      now={NOW}
      threads={ACC.threads}
      accounts={ACC.accounts}
      onAddAccount={fn()}
      onReconnect={fn()}
      onOpen={fn()}
    />
  </div>
);
export const TwoAccounts: Story = { name: 'Two accounts (one needs reconnecting)', render: () => tabbed(380) };
export const TwoAccountsDark: Story = { render: () => tabbed(380), globals: { theme: 'dark' } };
