import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../internal/storage';
import { Modal } from '../overlays/Modal';
import { COMMAND_BAR_RECENT_KEY, CommandBar, type CommandItem, type CommandProvider } from './CommandBar';

const commands = (spy: (s: string) => void = vi.fn()): CommandItem[] => [
  { id: 'sticky', label: 'New sticky', group: 'Board', shortcut: 'n', onSelect: () => spy('sticky') },
  { id: 'tidy', label: 'Tidy the board', group: 'Board', onSelect: () => spy('tidy') },
  { id: 'settings', label: 'Open settings', group: 'App', shortcut: ',', onSelect: () => spy('settings') },
  {
    id: 'demo',
    label: 'Demo: plan a goal',
    group: 'Tasks',
    keywords: ['plan', 'goal'],
    sub: 'A sample',
    onSelect: () => spy('demo'),
  },
];

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

function Bar(props: Partial<React.ComponentProps<typeof CommandBar>>) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button onClick={() => setOpen(true)}>launcher</button>
      <CommandBar
        commands={commands()}
        open={open}
        onOpenChange={setOpen}
        hotkey={false}
        storage={memoryStorage()}
        {...props}
      />
    </>
  );
}

describe('CommandBar', () => {
  it('renders the combobox and listbox, groups while empty, and closes on Escape', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <CommandBar
        commands={commands()}
        open
        onOpenChange={onOpenChange}
        hotkey={false}
        storage={memoryStorage()}
        placeholder="Ask anything"
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Command bar' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('placeholder', 'Ask anything');
    const list = screen.getByRole('listbox');
    expect(input).toHaveAttribute('aria-controls', list.id);
    expect(screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual(['Board', 'App', 'Tasks']);
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0].id);
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
  it('fuzzy-searches label, keywords and sub; arrows move; Enter closes then runs onSelect', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    const order: string[] = [];
    function C() {
      const [open, setOpen] = useState(true);
      return (
        <CommandBar
          commands={commands((s: string) => {
            order.push(`select:${s}:${open}`);
            spy(s);
          })}
          open={open}
          onOpenChange={(o) => {
            order.push(`open:${o}`);
            setOpen(o);
          }}
          hotkey={false}
          storage={memoryStorage()}
        />
      );
    }
    render(<C />);
    await user.type(screen.getByRole('combobox'), 'goal');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Demo: plan a goalA sample']);
    await user.clear(screen.getByRole('combobox'));
    await user.type(screen.getByRole('combobox'), 'board');
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Tidy the board');
    await user.keyboard('{ArrowDown}{ArrowUp}{Enter}');
    expect(spy).toHaveBeenCalledWith('tidy');
    expect(order[0]).toBe('open:false');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('shows display-only shortcut keycaps', () => {
    render(<Bar mac />);
    const sticky = screen.getAllByRole('option')[0];
    expect(sticky.querySelector('kbd')).toHaveTextContent('N');
  });
  it('shows the empty text when nothing matches', async () => {
    const user = userEvent.setup();
    render(<Bar emptyText="Nothing here" />);
    await user.type(screen.getByRole('combobox'), 'zzzz');
    expect(screen.getByRole('status')).toHaveTextContent('Nothing here');
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
  });
  it('runs async providers after a 200 ms debounce with minLength, aborts stale queries and drops their results', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const signals: AbortSignal[] = [];
    const resolvers: Array<(r: CommandItem[]) => void> = [];
    const ask: CommandProvider = {
      id: 'ask',
      group: 'Ask Jody',
      minLength: 3,
      search: (q, signal) => {
        signals.push(signal);
        return new Promise((res) => resolvers.push(() => res([{ id: `ask-${q}`, label: `Ask Jody: ${q}` }])));
      },
    };
    const search = vi.spyOn(ask, 'search');
    render(<Bar providers={[ask]} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'ab' } });
    await act(async () => void vi.advanceTimersByTime(300));
    expect(search).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'abc' } });
    await act(async () => void vi.advanceTimersByTime(199));
    expect(search).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(1));
    expect(search).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Searching');
    fireEvent.change(input, { target: { value: 'abcd' } });
    expect(signals[0].aborted).toBe(true);
    await act(async () => void vi.advanceTimersByTime(200));
    expect(search).toHaveBeenCalledTimes(2);
    await act(async () => {
      resolvers[0]([]);
      resolvers[1]([]);
    });
    await waitFor(() => expect(screen.getByRole('group', { name: 'Ask Jody' })).toBeInTheDocument());
    expect(screen.queryByText('Ask Jody: abc')).toBeNull();
    expect(screen.getByText('Ask Jody: abcd')).toBeInTheDocument();
  });
  it('reports provider failures in the status line', async () => {
    const user = userEvent.setup();
    render(<Bar debounceMs={0} providers={[async () => Promise.reject(new Error('x'))]} />);
    await user.type(screen.getByRole('combobox'), 'xy');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Some results could not be loaded'));
  });
  it('remembers picks under jodykit.commandbar.recent and lists them first', async () => {
    const user = userEvent.setup();
    const storage = memoryStorage();
    const { unmount } = render(<Bar storage={storage} />);
    await user.type(screen.getByRole('combobox'), 'settings');
    await user.keyboard('{Enter}');
    expect(JSON.parse(storage.get(COMMAND_BAR_RECENT_KEY)!)[0]).toMatchObject({ id: 'settings' });
    unmount();
    render(<Bar storage={storage} />);
    expect(screen.getAllByRole('group')[0]).toHaveAccessibleName('Recent');
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Open settings');
  });
  it('defaults to localStorage under jodykit.commandbar.recent with no provider mounted', async () => {
    const user = userEvent.setup();
    render(<CommandBar commands={commands()} open onOpenChange={() => {}} hotkey={false} />);
    await user.keyboard('{Enter}');
    expect(localStorage.getItem('jodykit.commandbar.recent')).toContain('"sticky"');
  });
  it('the hotkey toggles an uncontrolled bar; hotkey={false} registers nothing', () => {
    const { unmount } = render(
      <CommandBar commands={commands()} hotkey="mod+k" mac={false} storage={memoryStorage()} />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    unmount();
    render(<CommandBar commands={commands()} hotkey={false} mac={false} storage={memoryStorage()} />);
    fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('restores focus to the launcher and sits on the shared overlay stack', async () => {
    const user = userEvent.setup();
    function C() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Modal open onClose={() => {}} title="Under" />
          <button onClick={() => setOpen(true)}>launcher</button>
          <CommandBar
            commands={commands()}
            open={open}
            onOpenChange={setOpen}
            hotkey={false}
            storage={memoryStorage()}
          />
        </>
      );
    }
    render(<C />);
    // The open Modal moves focus inside after its entry delay. Let that settle, then move to the launcher, so the
    // Modal's own initial focus cannot land after the bar closes and take the focus the bar just gave back.
    const under = screen.getByRole('dialog', { name: 'Under' });
    await waitFor(() => expect(under).toContainElement(document.activeElement as HTMLElement));
    const launcher = screen.getByText('launcher');
    launcher.focus();
    await user.keyboard('{Enter}');
    expect(document.querySelector<HTMLElement>('[data-overlay="command-bar"]')!.style.zIndex).toBe('60');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Command bar' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Under' })).toBeInTheDocument();
    expect(launcher).toHaveFocus();
  });
  it('quick add previews and submits; Cmd/Ctrl+Enter saves when review is offered', async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    const review = vi.fn();
    render(
      <Bar
        quickAdd={{
          parse: (q) => (q.startsWith('+') ? { summary: q.slice(1) } : null),
          onSubmit: submit,
          onReview: review,
        }}
      />,
    );
    await user.type(screen.getByRole('combobox'), '+milk');
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Quick add');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(submit).toHaveBeenCalledWith({ summary: 'milk' });
    expect(review).not.toHaveBeenCalled();
  });
});
