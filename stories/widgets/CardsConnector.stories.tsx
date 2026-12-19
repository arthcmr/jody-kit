import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { CONNECTORS, ConnectorCard, type ConnectorCardProps, type ConnectorKey } from 'jody-kit/widgets';
import { ACCENT_CONTRAST_KNOWN, Cell, connectorRows, FIXED_NOW, Sheet, WIDTHS } from './_cardsShared';

const meta = {
  title: 'Widgets/Cards/ConnectorCard',
  component: ConnectorCard,
  args: {
    source: 'linear',
    now: FIXED_NOW,
    account: 'Maya Lin',
    onConnect: fn(),
    onPasteKey: fn(),
    onRefresh: fn(),
    onOpen: fn(),
    onDisconnect: fn(),
    onRowAction: fn(),
  },
  decorators: [
    (S) => (
      <div style={{ width: 380 }}>
        <S />
      </div>
    ),
  ],
  parameters: { layout: 'padded', ...ACCENT_CONTRAST_KNOWN },
} satisfies Meta<typeof ConnectorCard>;
export default meta;
type Story = StoryObj<typeof meta>;

const rowsOf = (s: ConnectorKey, view: string) => connectorRows(s, view);
const first = (s: ConnectorKey) => CONNECTORS[s].views[0]!.id;

export const Linear: Story = { args: { source: 'linear', rows: rowsOf('linear', 'issues') } };
export const LinearProjects: Story = {
  args: { source: 'linear', view: 'projects', rows: rowsOf('linear', 'projects') },
};
export const GitHub: Story = {
  args: { source: 'github', rows: rowsOf('github', 'reviews'), counts: { reviews: 5, mine: 2, issues: 0 }, total: 12 },
};
export const Notion: Story = { args: { source: 'notion', rows: rowsOf('notion', 'recent') } };
export const NotionPicker: Story = {
  args: {
    source: 'notion',
    view: 'database',
    rows: [],
    databases: [
      { id: 'd1', title: 'Roadmap', icon: '🗺' },
      { id: 'd2', title: 'Tasks' },
    ],
  },
};
export const GoogleDocs: Story = { args: { source: 'gdocs', rows: rowsOf('gdocs', 'recent') } };
export const GoogleSheets: Story = { args: { source: 'gsheets', rows: rowsOf('gsheets', 'recent') } };
export const Teams: Story = { args: { source: 'teams', rows: rowsOf('teams', 'important') } };
export const NotConnectedKey: Story = { args: { source: 'github', status: 'disconnected' } };
export const NotConnectedKeyError: Story = {
  args: { source: 'github', status: 'disconnected', connectError: 'That key was not accepted' },
};
export const NotConnectedGoogle: Story = { args: { source: 'gdocs', status: 'disconnected', googleSignedIn: false } };
export const NotConnectedOAuth: Story = { args: { source: 'teams', status: 'disconnected' } };
export const Connecting: Story = { args: { source: 'linear', status: 'connecting' } };
export const Loading: Story = { args: { source: 'linear', rows: null } };
export const Empty: Story = { args: { source: 'github', rows: [], view: 'reviews' } };
export const ErrorState: Story = { args: { source: 'linear', rows: null, error: 'Linear did not answer' } };
export const Checking: Story = { args: { source: 'linear', status: 'checking' } };
export const Preview: Story = { args: { source: 'linear', status: 'preview' } };
export const SizedByUser: Story = {
  args: { source: 'linear', rows: rowsOf('linear', 'issues'), sized: true },
  decorators: [
    (S) => (
      <div style={{ width: 380, height: 260 }}>
        <S />
      </div>
    ),
  ],
};

function Grid() {
  const keys = Object.keys(CONNECTORS) as ConnectorKey[];
  return (
    <Sheet>
      {WIDTHS.map((w) =>
        keys.flatMap((k) => [
          <Cell key={`${k}-${w}-rows`} label={`${CONNECTORS[k].name} rows, ${w}px`} width={w}>
            <ConnectorCard source={k} now={FIXED_NOW} account="Maya Lin" rows={connectorRows(k, first(k), 4)} />
          </Cell>,
          <Cell key={`${k}-${w}-off`} label={`${CONNECTORS[k].name} not connected, ${w}px`} width={w}>
            <ConnectorCard source={k} status="disconnected" googleSignedIn={false} />
          </Cell>,
          <Cell key={`${k}-${w}-empty`} label={`${CONNECTORS[k].name} empty, ${w}px`} width={w}>
            <ConnectorCard source={k} rows={[]} />
          </Cell>,
        ]),
      )}
      {WIDTHS.map((w) => (
        <Cell key={`l${w}`} label={`Loading, ${w}px`} width={w}>
          <ConnectorCard source="linear" rows={null} />
        </Cell>
      ))}
      {WIDTHS.map((w) => (
        <Cell key={`e${w}`} label={`Error, ${w}px`} width={w}>
          <ConnectorCard source="linear" rows={null} error="Linear did not answer" />
        </Cell>
      ))}
      {WIDTHS.map((w) => (
        <Cell key={`c${w}`} label={`Connecting, ${w}px`} width={w}>
          <ConnectorCard source="github" status="connecting" />
        </Cell>
      ))}
    </Sheet>
  );
}
/** Every source in connected, not connected and empty states, plus loading, error and connecting, at two widths. */
export const States: Story = { render: () => <Grid />, decorators: [], parameters: { layout: 'fullscreen' } };
export const StatesDark: Story = {
  render: () => <Grid />,
  decorators: [],
  parameters: { layout: 'fullscreen' },
  globals: { theme: 'dark' },
};

export const ConnectFlow: Story = {
  args: { source: 'github', status: 'disconnected' },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.type(c.getByLabelText('GitHub personal key'), 'ghp_example');
    await userEvent.click(c.getByRole('button', { name: 'Connect GitHub' }));
    await expect(args.onPasteKey).toHaveBeenCalledWith('ghp_example');
  },
};
export const OAuthConnectFlow: Story = {
  args: { source: 'teams', status: 'disconnected' },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Sign in with Microsoft' }));
    await expect(args.onConnect).toHaveBeenCalled();
  },
};
export const OpenRowAndRefresh: Story = {
  args: { source: 'linear', rows: rowsOf('linear', 'issues') },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(
      c.getAllByRole('button', { name: /./, hidden: false }).find((b) => b.className.includes('jk-conn-rowtitle'))!,
    );
    await expect(args.onOpen).toHaveBeenCalled();
    await userEvent.click(c.getByRole('button', { name: 'Refresh' }));
    await expect(args.onRefresh).toHaveBeenCalled();
  },
};

export type { ConnectorCardProps };
