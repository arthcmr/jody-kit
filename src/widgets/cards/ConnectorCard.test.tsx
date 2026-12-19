import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConnectorCard } from './ConnectorCard';
import { CONNECTORS, type ConnectorRow } from './connectorPresets';
import { SlackCard } from './SlackCard';

const NOW = Date.UTC(2026, 0, 15, 17, 41);
const ROWS: ConnectorRow[] = [
  {
    id: '1',
    title: 'Fix upload',
    key: 'PLT-1',
    state: 'Todo',
    at: NOW - 5 * 60000,
    url: 'https://tracker.example.org/1',
  },
];

describe('ConnectorCard', () => {
  it('has the six presets with empty texts', () => {
    expect(Object.keys(CONNECTORS)).toEqual(['linear', 'github', 'notion', 'gdocs', 'gsheets', 'teams']);
    expect(CONNECTORS.github.empty.reviews).toBe('No pull requests are waiting on your review.');
  });

  it('shows the key form when not connected and sends the pasted key', async () => {
    const onPasteKey = vi.fn();
    render(<ConnectorCard source="linear" status="disconnected" onPasteKey={onPasteKey} />);
    expect(screen.getByText('Not connected')).toBeInTheDocument();
    const btn = screen.getByRole('button', { name: /Connect Linear/ });
    expect(btn).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Linear personal key'), 'lin_api_x{Enter}');
    expect(onPasteKey).toHaveBeenCalledWith('lin_api_x');
  });

  it('calls onConnect for oauth and google sources and shows connecting', async () => {
    const onConnect = vi.fn();
    const { rerender } = render(<ConnectorCard source="teams" status="disconnected" onConnect={onConnect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Sign in with Microsoft' }));
    expect(onConnect).toHaveBeenCalledTimes(1);
    rerender(<ConnectorCard source="teams" status="connecting" onConnect={onConnect} />);
    expect(screen.getByRole('button', { name: 'Waiting for Microsoft…' })).toBeDisabled();
    rerender(<ConnectorCard source="gdocs" status="disconnected" googleSignedIn onConnect={onConnect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Allow Drive access' }));
    expect(onConnect).toHaveBeenCalledTimes(2);
  });

  it('renders rows, opens them and fires refresh and disconnect', async () => {
    const onOpen = vi.fn();
    const onRefresh = vi.fn();
    const onDisconnect = vi.fn();
    render(
      <ConnectorCard
        source="linear"
        now={NOW}
        rows={ROWS}
        account="Maya"
        onOpen={onOpen}
        onRefresh={onRefresh}
        onDisconnect={onDisconnect}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Fix upload' }));
    expect(onOpen).toHaveBeenCalledWith(ROWS[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await userEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(onRefresh).toHaveBeenCalled();
    expect(onDisconnect).toHaveBeenCalled();
    expect(screen.getByText('Maya')).toBeInTheDocument();
  });

  it('covers loading, empty with the per-view text, and error', async () => {
    const onRefresh = vi.fn();
    const { rerender } = render(<ConnectorCard source="github" rows={null} />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    rerender(<ConnectorCard source="github" rows={[]} view="mine" />);
    expect(screen.getByText('You have no open pull requests.')).toBeInTheDocument();
    rerender(<ConnectorCard source="github" rows={[]} view="reviews" />);
    expect(screen.getByText('No pull requests are waiting on your review.')).toBeInTheDocument();
    rerender(<ConnectorCard source="github" error="It did not answer" onRefresh={onRefresh} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRefresh).toHaveBeenCalled();
  });

  it('switches views from the tabs', async () => {
    const onViewChange = vi.fn();
    render(<ConnectorCard source="linear" rows={ROWS} onViewChange={onViewChange} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Projects' }));
    expect(onViewChange).toHaveBeenCalledWith('projects');
  });
});

describe('SlackCard', () => {
  const rows: ConnectorRow[] = [
    {
      id: 'a',
      title: 't',
      text: 'Can you look?',
      who: 'Maya Lin',
      where: '#launch',
      at: NOW - 60000,
      important: true,
      score: 9,
      unread: true,
    },
    { id: 'b', title: 't', text: 'Lunch is in', who: 'Omar Reyes', where: '#general', at: NOW - 120000 },
  ];
  it('ranks Important, counts tabs, shows unread and switches to all', async () => {
    render(<SlackCard rows={rows} now={NOW} />);
    expect(screen.getByRole('tab', { name: /Important/ })).toHaveTextContent('1');
    expect(screen.getByRole('tab', { name: /All mentions/ })).toHaveTextContent('2');
    expect(screen.getAllByText(/unread/).length).toBeGreaterThan(0);
    expect(screen.queryByText('Lunch is in')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: /All mentions/ }));
    expect(screen.getByText('Lunch is in')).toBeInTheDocument();
  });
  it('sends a reply', async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<SlackCard rows={rows} now={NOW} onSend={onSend} />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Reply' })[0]!);
    await userEvent.type(screen.getByLabelText('Reply to Maya Lin'), 'On it');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledWith(rows[0], 'On it');
  });
  it('connects through the button', async () => {
    const onConnect = vi.fn();
    render(<SlackCard status="disconnected" onConnect={onConnect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Connect Slack' }));
    expect(onConnect).toHaveBeenCalled();
  });
});
