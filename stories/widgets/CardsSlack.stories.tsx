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

const slow = (text: string) => async (_r: unknown, _c: string, ctx: { onText: (t: string) => void }) => {
  const words = text.split(' ');
  let acc = '';
  for (const w of words) {
    acc = acc ? `${acc} ${w}` : w;
    ctx.onText(acc);
    await new Promise((r) => setTimeout(r, 250));
  }
};
const openThread = async (canvasElement: HTMLElement, i = 0) => {
  const c = within(canvasElement);
  await userEvent.click(c.getAllByRole('button', { name: 'Reply' })[i]!);
  return c;
};

export const ThreadOpen: Story = {
  play: async ({ canvasElement }) => {
    const c = await openThread(canvasElement);
    await expect(c.getByText('Thread')).toBeInTheDocument();
    // Put on board stays reachable inside the open thread (the other rows keep their own).
    const thread = within(canvasElement.querySelector<HTMLElement>('[data-jk-part="thread"]')!);
    await expect(thread.getByRole('button', { name: 'Put on board' })).toBeInTheDocument();
  },
};
export const ThreadOpenDark: Story = { ...ThreadOpen, globals: { theme: 'dark' } };
export const ThreadDirectMessage: Story = {
  play: async ({ canvasElement }) => {
    const c = await openThread(canvasElement, 3);
    await expect(c.getByPlaceholderText(/^Message /)).toBeInTheDocument();
  },
};
export const Drafting: Story = {
  args: {
    onDraft: slow('Thanks for flagging this. I will read it this afternoon and answer by five.') as never,
  },
  play: async ({ canvasElement }) => {
    const c = await openThread(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Jody, draft a reply' }));
    await expect(c.getByText('is typing…')).toBeInTheDocument();
  },
};
export const Sent: Story = {
  args: { onSend: fn(async () => {}) },
  play: async ({ canvasElement, args }) => {
    const c = await openThread(canvasElement);
    await userEvent.type(c.getByLabelText(/^Reply to /), 'On it, @team');
    await userEvent.keyboard('{Enter}');
    await expect(args.onSend).toHaveBeenCalled();
    await expect(await c.findByText('1 reply')).toBeInTheDocument();
  },
};
export const ReplyFlow: Story = {
  play: async ({ canvasElement, args }) => {
    const c = await openThread(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Jody, draft a reply' }));
    await expect(
      await c.findByDisplayValue('Thanks, I will look at this today.', undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Send now' }));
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
