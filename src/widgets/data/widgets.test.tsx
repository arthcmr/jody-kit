import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Timeline } from './Timeline';
import { Meetings } from './Meetings';
import { Inbox, type InboxThread } from './Inbox';
import { Brief } from './Brief';
import { Checklist } from './Checklist';
import { ListWidget } from './ListWidget';
import { NoteWidget } from './NoteWidget';
import { LinksWidget } from './LinksWidget';
import { Kpi } from './Kpi';
import { ProgressWidget } from './ProgressWidget';
import { TableWidget } from './TableWidget';
import { fmtRel, progressPct, safeUrl, senderInitials } from './format';
import { SafeText } from './parts';

const NOW = Date.UTC(2026, 0, 15, 17, 41);
const H = 3600000;
const TZ = { timeZone: 'America/Los_Angeles', locale: 'en-US' };

describe('format', () => {
  it('ports the app helpers', () => {
    expect(fmtRel(NOW - 30000, NOW)).toBe('just now');
    expect(fmtRel(NOW - 12 * 60000, NOW)).toBe('12m ago');
    expect(fmtRel(NOW - 3 * H, NOW)).toBe('3h ago');
    expect(fmtRel(NOW - 3 * 24 * H, NOW, TZ)).toBe('Jan 12');
    expect(senderInitials('Maya Lindqvist <maya@example.com>')).toBe('ML');
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('https://example.org/a')).toBe('https://example.org/a');
    expect(progressPct({ value: 3, target: 4 })).toBe(75);
    expect(progressPct({ pct: 140 })).toBe(100);
  });

  it('SafeText draws bold, italic and safe links only', async () => {
    const onOpenLink = vi.fn();
    render(<SafeText text="**Hi** *there* [doc](https://example.org/x) [bad](javascript:x)" onOpenLink={onOpenLink} />);
    expect(screen.getByText('Hi').tagName).toBe('STRONG');
    expect(screen.getByText('there').tagName).toBe('EM');
    await userEvent.click(screen.getByRole('button', { name: /doc/ }));
    expect(onOpenLink).toHaveBeenCalledWith('https://example.org/x');
    expect(screen.queryByRole('button', { name: /bad/ })).toBeNull();
  });
});

describe('shared states', () => {
  it.each([
    ['timeline', <Timeline key="t" events={[]} />, 'Clear day.'],
    ['meetings', <Meetings key="m" events={[]} />, 'No more meetings today.'],
    ['inbox', <Inbox key="i" threads={[]} />, 'Inbox zero on what matters.'],
    ['brief', <Brief key="b" />, 'Your brief shows up here.'],
    ['checklist', <Checklist key="c" items={[]} />, 'Drag stickies into Now, or tell me what matters this week.'],
    ['list', <ListWidget key="l" items={[]} />, 'Nothing here right now.'],
    ['note', <NoteWidget key="n" />, "Tell me your focus for the week and I'll keep it here."],
    ['links', <LinksWidget key="k" links={[]} />, 'No links yet.'],
    ['kpi', <Kpi key="p" />, 'No number to show yet.'],
    ['progress', <ProgressWidget key="g" rows={[]} />, 'No goals tracked yet.'],
    ['table', <TableWidget key="a" rows={[]} />, 'No rows yet.'],
  ])('%s shows its empty line', (_k, el, text) => {
    render(el);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('loading, error and connect replace the body', async () => {
    const onRetry = vi.fn();
    const { rerender, container } = render(<Inbox threads={[]} state="loading" />);
    expect(container.querySelector('[data-state="loading"]')).not.toBeNull();
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(<Inbox threads={[]} state="error" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
    rerender(<Inbox threads={[]} state="connect" stateLabels={{ connect: 'Connect Gmail.' }} />);
    expect(screen.getByText('Connect Gmail.')).toBeInTheDocument();
  });

  it('state empty shows the empty line even with data', () => {
    render(<ListWidget items={[{ id: '1', title: 'A' }]} state="empty" />);
    expect(screen.getByText('Nothing here right now.')).toBeInTheDocument();
  });
});

describe('Timeline', () => {
  it('draws events in the 8 hour window and the now line', () => {
    const { container } = render(
      <Timeline
        now={NOW}
        {...TZ}
        events={[
          { id: 'a', title: 'Standup', start: NOW + H, end: NOW + 1.5 * H },
          { id: 'b', title: 'Tomorrow', start: NOW + 20 * H, end: NOW + 21 * H },
        ]}
      />,
    );
    expect(screen.getByTitle('Standup')).toBeInTheDocument();
    expect(screen.queryByTitle('Tomorrow')).toBeNull();
    expect(screen.getByRole('separator', { name: 'Now' })).toBeInTheDocument();
    expect(container.querySelectorAll('.border-line\\/70')).toHaveLength(5);
  });
});

describe('Meetings', () => {
  it('shows times, prep, and Join on the first row only', async () => {
    const onJoin = vi.fn();
    render(
      <Meetings
        now={NOW}
        {...TZ}
        onJoin={onJoin}
        preps={{ m1: 'Bring the numbers' }}
        events={[
          { id: 'm1', title: 'Pricing review', start: NOW + 0.5 * H, end: NOW + H, join: 'https://meet.example.org/a' },
          {
            id: 'm2',
            title: 'Design sync',
            start: NOW + 3 * H,
            end: NOW + 4 * H,
            join: 'https://meet.example.org/b',
            attendees: ['Ana', 'Bo', 'Cy'],
          },
        ]}
      />,
    );
    expect(screen.getByText('Bring the numbers')).toBeInTheDocument();
    expect(screen.getByText('Ana, Bo')).toBeInTheDocument();
    const joins = screen.getAllByRole('button', { name: 'Join' });
    expect(joins).toHaveLength(1);
    await userEvent.click(joins[0]!);
    expect(onJoin).toHaveBeenCalledWith('https://meet.example.org/a', expect.objectContaining({ id: 'm1' }));
    expect(screen.getByText('10:11 AM').closest('[data-soon]')).not.toBeNull();
  });
});

describe('Inbox', () => {
  const t: InboxThread = {
    id: 't1',
    subject: 'Q1 plan',
    from: 'Maya Lindqvist <maya@example.com>',
    snippet: 'Can you look',
    at: NOW - 12 * 60000,
    unread: true,
    url: 'https://mail.example.org/t1',
  };
  it('draws avatar, text, time and actions', async () => {
    const onOpen = vi.fn();
    const onPutOnBoard = vi.fn();
    const onReplyWithJody = vi.fn();
    render(
      <Inbox
        threads={[t]}
        tags={{ t1: 'Needs a reply' }}
        now={NOW}
        onOpen={onOpen}
        onPutOnBoard={onPutOnBoard}
        onReplyWithJody={onReplyWithJody}
      />,
    );
    expect(screen.getByText('ML')).toBeInTheDocument();
    expect(screen.getByText('Q1 plan · Needs a reply')).toBeInTheDocument();
    expect(screen.getByText('12m ago')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Maya/ }));
    expect(onOpen).toHaveBeenCalledWith(t);
    await userEvent.click(screen.getByRole('button', { name: 'Put on board' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reply with Jody' }));
    expect(onPutOnBoard).toHaveBeenCalledWith(t);
    expect(onReplyWithJody).toHaveBeenCalledWith(t);
  });
  it('hides actions without handlers', () => {
    render(<Inbox threads={[t]} now={NOW} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  describe('account tabs', () => {
    const accounts = [
      { email: 'maya@example.com', ok: true },
      { email: 'omar@example.org', ok: false, reason: 'Google signed it out' },
    ];
    const rows: InboxThread[] = [
      { ...t, id: 'a1', account: 'maya@example.com', subject: 'Plan A' },
      { ...t, id: 'a2', account: 'maya@example.com', subject: 'Plan B' },
    ];
    it('draws no tabs without accounts', () => {
      render(<Inbox threads={rows} now={NOW} />);
      expect(screen.queryByRole('tablist')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Add another Gmail' })).toBeNull();
    });
    it('filters rows by tab, shows the account in All and the thread count', async () => {
      render(<Inbox threads={rows} accounts={accounts} now={NOW} />);
      expect(screen.getByRole('tablist', { name: 'Gmail accounts' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getAllByText('· maya')).toHaveLength(2);
      expect(screen.getByRole('tab', { name: /maya/ })).toHaveTextContent('2');
      expect(screen.getByTitle('maya@example.com')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('tab', { name: /maya/ }));
      expect(screen.queryByText('· maya')).toBeNull();
      expect(screen.getByText(/Plan A/)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('tab', { name: /omar/ }));
      expect(screen.queryByText(/Plan A/)).toBeNull();
    });
    it('adds the domain when two accounts share a name', () => {
      render(
        <Inbox
          threads={[]}
          accounts={[{ email: 'maya@example.com' }, { email: 'maya@example.org' }, { email: 'omar@example.com' }]}
        />,
      );
      expect(screen.getAllByRole('tab', { name: /maya@example/ })).toHaveLength(2);
      expect(screen.getByRole('tab', { name: /^omar/ })).toBeInTheDocument();
    });
    it('shows the reconnect state, flags the account and calls the handlers', async () => {
      const onReconnect = vi.fn();
      const onAddAccount = vi.fn();
      render(
        <Inbox threads={rows} accounts={accounts} now={NOW} onReconnect={onReconnect} onAddAccount={onAddAccount} />,
      );
      expect(screen.getByRole('img', { name: 'needs reconnecting' })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('tab', { name: /omar/ }));
      expect(screen.getByText(/Google signed omar@example.org out of Jody\./)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
      expect(onReconnect).toHaveBeenCalledWith('omar@example.org');
      await userEvent.click(screen.getByRole('button', { name: 'Add another Gmail' }));
      expect(onAddAccount).toHaveBeenCalledTimes(1);
    });
    it('shows the normal empty text for an empty healthy account', async () => {
      render(<Inbox threads={rows} accounts={[...accounts, { email: 'zoe@example.com' }]} now={NOW} />);
      await userEvent.click(screen.getByRole('tab', { name: /zoe/ }));
      expect(screen.getByText('Inbox zero on what matters.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reconnect' })).toBeNull();
    });
  });
});

describe('Brief', () => {
  it('draws headline, at most 5 bullets, link and ask', async () => {
    const onOpen = vi.fn();
    const onAsk = vi.fn();
    render(
      <Brief
        headline="Three things"
        bullets={['a', 'b', 'c', 'd', 'e', 'f']}
        link="https://www.example.org/p"
        ask="Move the sync?"
        onOpen={onOpen}
        onAsk={onAsk}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    await userEvent.click(screen.getByRole('button', { name: 'example.org' }));
    expect(onOpen).toHaveBeenCalledWith('https://www.example.org/p');
    await userEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(onAsk).toHaveBeenCalledWith('Move the sync?');
  });
  it('shows the body when there are no bullets', () => {
    render(<Brief body={'- one\n- two'} />);
    expect(screen.getByText('one')).toBeInTheDocument();
  });
});

describe('Checklist', () => {
  const items = [
    { id: 'a', label: 'Send invoice', done: false },
    { id: 'b', label: 'Book flights', done: true },
  ];
  it('is read-only without onToggle', () => {
    render(<Checklist items={items} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText('Book flights').closest('li')!.className).toContain('line-through');
  });
  it('toggles with onToggle', async () => {
    const onToggle = vi.fn();
    render(<Checklist items={items} onToggle={onToggle} />);
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes[1]).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(boxes[0]!);
    expect(onToggle).toHaveBeenCalledWith('a', true);
    boxes[1]!.focus();
    await userEvent.keyboard(' ');
    expect(onToggle).toHaveBeenCalledWith('b', false);
  });
});

describe('List, Note, Links', () => {
  it('list rows open their URL', async () => {
    const onOpen = vi.fn();
    render(
      <ListWidget
        items={[
          { id: '1', title: 'Contract', meta: 'Waiting on Bo', url: 'https://docs.example.org/c' },
          { id: '2', title: 'No link' },
        ]}
        onOpen={onOpen}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /Contract/ }));
    expect(onOpen).toHaveBeenCalledWith('https://docs.example.org/c', expect.objectContaining({ id: '1' }));
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
  it('note draws block text', () => {
    render(<NoteWidget text={'Focus\n- ship it'} />);
    expect(screen.getByText('ship it')).toBeInTheDocument();
  });
  it('links show title and domain', async () => {
    const onOpen = vi.fn();
    render(
      <LinksWidget
        links={[{ url: 'https://www.example.org/a' }, { url: 'https://b.example.org', title: 'Roadmap' }]}
        onOpen={onOpen}
      />,
    );
    const list = screen.getByRole('list');
    expect(within(list).getAllByText('example.org')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: /Roadmap/ }));
    expect(onOpen).toHaveBeenCalledWith('https://b.example.org', expect.anything());
  });
});

describe('Kpi, Progress, Table', () => {
  it('kpi colors the delta and draws the spark', () => {
    const { container, rerender } = render(
      <Kpi value="$48.2K" label="Monthly revenue" delta="-4.2%" spark={[1, 3, 2]} />,
    );
    expect(screen.getByText('-4.2%').className).toContain('text-loss');
    expect(container.querySelector('[data-jk-part="spark"]')).not.toBeNull();
    rerender(<Kpi value={0} delta="+1%" />);
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('+1%').className).toContain('text-gain');
  });
  it('kpi draws the charts Sparkline in the trend color', () => {
    const { container, rerender } = render(<Kpi value={1} spark={[1, 3, 2]} />);
    const up = container.querySelector('[data-jk="sparkline"]')!;
    expect(up).toHaveAttribute('data-trend', 'up');
    expect(up).toHaveAttribute('width', '118');
    expect(up.getAttribute('class')).toContain('jk-kpi-spark');
    rerender(<Kpi value={1} spark={[3, 1]} />);
    expect(container.querySelector('[data-jk="sparkline"]')).toHaveAttribute('data-trend', 'down');
    rerender(<Kpi value={1} spark={[3]} />);
    expect(container.querySelector('[data-jk="sparkline"]')).toBeNull();
  });
  it('progress shows rounded percentages and bars', () => {
    render(
      <ProgressWidget
        rows={[
          { label: 'Hire', value: 1, target: 3 },
          { label: 'Ship', pct: 80 },
        ]}
      />,
    );
    expect(screen.getByText('33%')).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar')).toHaveLength(2);
  });
  it('table shows heads and at most 12 rows, arrays or objects', () => {
    const rows = Array.from({ length: 14 }, (_, i) => (i % 2 ? [`r${i}`, i] : { a: `r${i}`, b: i }));
    render(<TableWidget columns={['Item', 'Units']} rows={rows} />);
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
    expect(screen.getAllByRole('row')).toHaveLength(13);
    expect(screen.getByText('r1')).toBeInTheDocument();
    expect(screen.getByText('+ 2 more')).toBeInTheDocument();
  });
});
