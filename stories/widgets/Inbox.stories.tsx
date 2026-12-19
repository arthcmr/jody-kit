import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Inbox } from '../../src/widgets/data/Inbox';
import { WidgetView } from '../../src/widgets/data/WidgetView';
import { sampleWidgetData } from '../../src/widgets/data/samples';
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

const onAction = fn();
/** The widget view turns "+" and "Reconnect" into the `addAccount` and `reconnect` actions. The count and the dot sit in each tab's badge, the address in its hover text. */
export const AccountActions: Story = {
  render: () => {
    const d = sampleWidgetData('inbox', 1);
    return (
      <div style={{ width: 380 }}>
        <WidgetView recipe={d.recipe} data={{ view: ACC }} status="ok" now={NOW} onAction={onAction} />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const tabs = c.getAllByRole('tab');
    await expect(tabs[1]).toHaveAttribute('title', 'maya@example.com');
    await expect(tabs[1]!.querySelector('[data-jk-part="tab-badge"]')).not.toBeNull();
    await userEvent.click(c.getByRole('button', { name: 'Add another Gmail' }));
    await expect(onAction).toHaveBeenLastCalledWith({ name: 'addAccount', payload: undefined });
    await userEvent.click(tabs[2]!);
    await userEvent.click(c.getByRole('button', { name: 'Reconnect' }));
    await expect(onAction).toHaveBeenLastCalledWith({ name: 'reconnect', payload: { account: 'maya@example.org' } });
  },
};
