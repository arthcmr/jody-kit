import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { SlackCard } from 'jody-kit/widgets';
import { ACCENT_CONTRAST_KNOWN, Cell, FIXED_NOW, Sheet, slackRows, WIDTHS } from './_cardsShared';

const meta = {
  title: 'Widgets/Cards/SlackCard',
  component: SlackCard,
  args: {
    now: FIXED_NOW,
    account: 'Orchard',
    rows: slackRows(6),
    onConnect: fn(),
    onRefresh: fn(),
    onDisconnect: fn(),
    onRowAction: fn(),
    onSend: fn(async () => {}),
    onDraft: fn(async () => 'Thanks, I will look at this today.'),
  },
  decorators: [
    (S) => (
      <div style={{ width: 380 }}>
        <S />
      </div>
    ),
  ],
  parameters: { layout: 'padded', ...ACCENT_CONTRAST_KNOWN },
} satisfies Meta<typeof SlackCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Important: Story = {};
export const AllMentions: Story = { args: { view: 'all' } };
export const NothingImportant: Story = { args: { rows: slackRows(6).map((r) => ({ ...r, important: false })) } };
export const NotConnected: Story = { args: { status: 'disconnected', rows: undefined } };
export const Connecting: Story = { args: { status: 'connecting', rows: undefined } };
export const Unconfigured: Story = {
  args: {
    status: 'unconfigured',
    setupHint: 'Add the Slack app’s Client ID to .env, then build again.',
    rows: undefined,
  },
};
export const Loading: Story = { args: { rows: null } };
export const Empty: Story = { args: { rows: [] } };
export const ErrorState: Story = { args: { rows: null, error: 'Slack did not answer' } };

function Grid() {
  return (
    <Sheet>
      {WIDTHS.flatMap((w) => [
        <Cell key={`a${w}`} label={`Important, ${w}px`} width={w}>
          <SlackCard now={FIXED_NOW} account="Orchard" rows={slackRows(6)} />
        </Cell>,
        <Cell key={`b${w}`} label={`All mentions, ${w}px`} width={w}>
          <SlackCard now={FIXED_NOW} account="Orchard" view="all" rows={slackRows(6)} />
        </Cell>,
        <Cell key={`c${w}`} label={`Not connected, ${w}px`} width={w}>
          <SlackCard status="disconnected" />
        </Cell>,
        <Cell key={`d${w}`} label={`Loading, ${w}px`} width={w}>
          <SlackCard rows={null} />
        </Cell>,
        <Cell key={`e${w}`} label={`Empty, ${w}px`} width={w}>
          <SlackCard rows={[]} />
        </Cell>,
        <Cell key={`f${w}`} label={`Error, ${w}px`} width={w}>
          <SlackCard rows={null} error="Slack did not answer" />
        </Cell>,
      ])}
    </Sheet>
  );
}
export const States: Story = { render: () => <Grid />, decorators: [], parameters: { layout: 'fullscreen' } };
export const StatesDark: Story = {
  render: () => <Grid />,
  decorators: [],
  parameters: { layout: 'fullscreen' },
  globals: { theme: 'dark' },
};

export const ReplyFlow: Story = {
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getAllByRole('button', { name: 'Reply' })[0]!);
    await userEvent.click(c.getByRole('button', { name: 'Jody, draft it' }));
    await expect(await c.findByDisplayValue('Thanks, I will look at this today.')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Send' }));
    await expect(args.onSend).toHaveBeenCalled();
  },
};
export const ConnectCallback: Story = {
  args: { status: 'disconnected', rows: undefined },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Connect Slack' }));
    await expect(args.onConnect).toHaveBeenCalled();
  },
};
