import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WidgetView, frameStateOf, widgetMeta } from './WidgetView';
import { getRenderer, WIDGET_RENDERERS } from './renderers';
import { RENDERER_NAMES } from './recipe';
import { inboxAccountsSample, sampleWidgetData, SAMPLE_NOW } from './samples';

const NOW = SAMPLE_NOW;

describe('frameStateOf and widgetMeta', () => {
  it('maps statuses like WidgetFrame', () => {
    expect(frameStateOf(undefined, false)).toBe('loading');
    expect(frameStateOf('disconnected', true)).toBe('connect');
    expect(frameStateOf('empty', true)).toBe('empty');
    expect(frameStateOf('error', false)).toBe('error');
    expect(frameStateOf('error', true)).toBe('ready');
    expect(frameStateOf('stale', true)).toBe('ready');
  });
  it('builds the tooltip', () => {
    expect(widgetMeta('ok', NOW - 3 * 60000, true, NOW)).toBe('updated 3m ago');
    expect(widgetMeta('stale', NOW - 60000, true, NOW)).toBe('updated 1m ago, refreshing');
    expect(widgetMeta('error', undefined, true, NOW)).toBe('couldn’t refresh, showing older data');
  });
});

describe('registry', () => {
  it('has the 12 renderers and takes overrides', () => {
    expect(Object.keys(WIDGET_RENDERERS).sort()).toEqual([...RENDERER_NAMES].sort());
    const X = () => null;
    expect(getRenderer('custom', { custom: X })).toBe(X);
    expect(getRenderer('nope')).toBeUndefined();
  });
});

describe('WidgetView inbox accounts', () => {
  const setup = () => {
    const onAction = vi.fn();
    const d = sampleWidgetData('inbox', 1);
    render(
      <WidgetView
        recipe={d.recipe}
        data={{ view: inboxAccountsSample(1, NOW) }}
        status="ok"
        now={NOW}
        onAction={onAction}
      />,
    );
    return onAction;
  };
  it('draws the account tabs from the widget data', () => {
    setup();
    expect(screen.getByRole('tablist', { name: 'Gmail accounts' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });
  it('reports "+" as addAccount', async () => {
    const onAction = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add another Gmail' }));
    expect(onAction).toHaveBeenLastCalledWith({ name: 'addAccount', payload: undefined });
  });
  it('reports Reconnect as reconnect with the address', async () => {
    const onAction = setup();
    await userEvent.click(screen.getAllByRole('tab')[2]!);
    await userEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    expect(onAction).toHaveBeenLastCalledWith({ name: 'reconnect', payload: { account: 'maya@example.org' } });
  });
  it('draws no tabs when the data has no accounts', () => {
    const d = sampleWidgetData('inbox', 1);
    render(<WidgetView recipe={d.recipe} data={d.data} status="ok" now={NOW} />);
    expect(screen.queryByRole('tablist', { name: 'Gmail accounts' })).toBeNull();
  });
});

describe('WidgetView', () => {
  it.each(RENDERER_NAMES)('renders %s from its sample', (kind) => {
    const d = sampleWidgetData(kind, 1);
    const { container } = render(
      <WidgetView recipe={d.recipe} data={d.data} status="ok" now={NOW} timeZone="America/Los_Angeles" />,
    );
    expect(container.querySelector(`[data-jk="widget-${kind}"]`)).not.toBeNull();
  });

  it('shows the Gmail source and reports opens and menu actions', async () => {
    const onAction = vi.fn();
    const d = sampleWidgetData('inbox', 1);
    render(<WidgetView recipe={d.recipe} data={d.data} status="ok" now={NOW} onAction={onAction} />);
    expect(screen.getByText('Gmail')).toBeInTheDocument();
    await userEvent.click(
      screen.getAllByRole('button', { name: /Q1|Contract|Offsite|Design|Invoice|Hiring|Launch/ })[0]!,
    );
    expect(onAction.mock.lastCall![0]).toMatchObject({
      name: 'open',
      payload: { url: expect.stringContaining('mail.example.org') },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Inbox menu' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Settings' }));
    expect(onAction.mock.lastCall![0]).toEqual({ name: 'settings', payload: undefined });
  });

  it('loading, error, empty and connect come from status', async () => {
    const onAction = vi.fn();
    const recipe = {
      name: 'Inbox',
      renderer: 'inbox' as const,
      empty: { disconnected: 'Connect Gmail to see mail.', empty: 'All quiet.' },
    };
    const { rerender } = render(<WidgetView recipe={recipe} onAction={onAction} />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(<WidgetView recipe={recipe} status="empty" data={{}} onAction={onAction} />);
    expect(screen.getByText('All quiet.')).toBeInTheDocument();
    rerender(<WidgetView recipe={recipe} status="error" onAction={onAction} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onAction.mock.lastCall![0]).toEqual({ name: 'refresh', payload: undefined });
    rerender(
      <WidgetView
        recipe={recipe}
        status="disconnected"
        data={{ missing: 'gmail', reason: 'quota exceeded' }}
        onAction={onAction}
      />,
    );
    expect(screen.getByText('Not connected')).toBeInTheDocument();
    expect(screen.getByText('Google said: quota exceeded')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Allow Gmail access' }));
    expect(onAction.mock.lastCall![0]).toEqual({ name: 'connect', payload: { missing: 'gmail' } });
    rerender(
      <WidgetView recipe={recipe} status="disconnected" signedIn data={{ missing: 'gmail', reason: 'not granted' }} />,
    );
    expect(screen.getByText('Jody reads your mail to flag what matters. It never sends.')).toBeInTheDocument();
    expect(screen.queryByText(/Google said/)).toBeNull();
  });

  it('shows the unknown renderer notice', () => {
    render(<WidgetView renderer="chart" title="Chart" status="ok" data={{}} />);
    expect(screen.getByText('Update Jody to see this widget')).toBeInTheDocument();
  });

  it('turns two or more tabs into a tab strip', async () => {
    const onAction = vi.fn();
    const d = sampleWidgetData('note');
    render(
      <WidgetView
        recipe={d.recipe}
        data={d.data}
        status="ok"
        tabs={[
          { id: 'a', title: 'Focus', renderer: 'note' },
          { id: 'b', title: 'Inbox', renderer: 'inbox' },
        ]}
        activeTab="a"
        onAction={onAction}
      />,
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Inbox' }));
    expect(onAction.mock.lastCall![0]).toEqual({ name: 'tab', payload: { id: 'b' } });
  });
});
