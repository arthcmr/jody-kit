import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useState } from 'react';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import { Button } from 'jody-kit/primitives';
import { CommandBar, memoryStorage, type CommandItem, type CommandProvider } from 'jody-kit/shortcuts';

const NOTES = ['Seed round notes', 'Beta launch plan', 'Pricing for the team plan', 'Weekly review'];

function useCommands(log: (s: string) => void): CommandItem[] {
  return useMemo(
    () => [
      { id: 'sticky', label: 'New sticky', group: 'Board', shortcut: 'n', onSelect: () => log('sticky') },
      { id: 'tidy', label: 'Tidy the board', group: 'Board', onSelect: () => log('tidy') },
      { id: 'focus', label: 'Switch Planning or Focus', group: 'Board', shortcut: 'f', onSelect: () => log('focus') },
      { id: 'list', label: 'Switch canvas or list', group: 'Board', shortcut: 'l', onSelect: () => log('list') },
      {
        id: 'demo-plan',
        label: 'Demo: plan a goal',
        group: 'Jody tasks',
        keywords: ['demo', 'plan'],
        onSelect: () => log('plan'),
      },
      { id: 'settings', label: 'Open settings', group: 'Jody', shortcut: ',', onSelect: () => log('settings') },
      { id: 'theme', label: 'Toggle dark mode', group: 'Jody', shortcut: 'mod+shift+l', onSelect: () => log('theme') },
      {
        id: 'w-weather',
        label: 'Add widget: Weather',
        group: 'Widgets',
        keywords: ['widget'],
        sub: 'Forecast for a city',
        onSelect: () => log('weather'),
      },
    ],
    [log],
  );
}

const providers: CommandProvider[] = [
  {
    id: 'ask',
    group: 'Ask Jody',
    minLength: 3,
    search: async (q) => [
      { id: `ask-${q}`, label: `Ask Jody: ${q}` },
      { id: `widget-${q}`, label: `Make a widget: ${q}` },
    ],
  },
  {
    id: 'local',
    group: 'Your notes',
    minLength: 2,
    search: (q, signal) =>
      new Promise((res, rej) => {
        const t = setTimeout(
          () =>
            res(
              NOTES.filter((n) => n.toLowerCase().includes(q.toLowerCase())).map((n, i) => ({
                id: `n${i}`,
                label: n,
                sub: 'On your board',
              })),
            ),
          250,
        );
        signal.addEventListener('abort', () => {
          clearTimeout(t);
          rej(new DOMException('Aborted', 'AbortError'));
        });
      }),
  },
];

function Demo({ startOpen = true, onLog = () => {} }: { startOpen?: boolean; onLog?: (s: string) => void }) {
  const [open, setOpen] = useState(startOpen);
  const commands = useCommands(onLog);
  const storage = useMemo(() => memoryStorage(), []);
  return (
    <>
      <Button onClick={() => setOpen(true)} kbd="⌘K">
        Search
      </Button>
      <CommandBar
        commands={commands}
        providers={providers}
        open={open}
        onOpenChange={setOpen}
        hotkey="mod+k"
        storage={storage}
        mac
        placeholder="Ask Jody, add a widget, search your notes"
      />
    </>
  );
}

const meta = {
  title: 'Overlays/CommandBar',
  component: CommandBar,
  parameters: {
    docs: {
      description: {
        component:
          'jody-kit/shortcuts. Groups, keywords, sub text, display-only shortcuts, async providers with `minLength`, 200 ms debounce, AbortSignal and stale-result dropping, recents (storage adapter), fuzzy search, combobox and listbox roles, portal, focus trap and return.',
      },
    },
  },
  args: { onOpenChange: fn() },
} satisfies Meta<typeof CommandBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = { render: () => <Demo /> };

/** Typing filters with fuzzy search; providers add groups once the query is long enough. */
export const AsyncProviders: Story = {
  render: () => <Demo />,
  play: async () => {
    const input = await screen.findByRole('combobox', { name: 'Search commands' });
    await waitFor(() => expect(input).toHaveFocus());
    await userEvent.type(input, 'plan');
    await screen.findByRole('group', { name: 'Ask Jody' });
    await screen.findByRole('group', { name: 'Your notes' }, { timeout: 2000 });
    await expect(screen.getAllByRole('option')[0]).toHaveTextContent('Demo: plan a goal');
  },
};

/** Arrow keys move the active option; Enter closes the bar, runs the command and returns focus. */
export const KeyboardSelect: Story = {
  args: { onOpenChange: fn() },
  render: (args) => <Demo startOpen={false} onLog={args.onOpenChange as (s: string) => void} />,
  play: async ({ canvasElement, args }) => {
    const trigger = within(canvasElement).getByRole('button', { name: /Search/ });
    await userEvent.click(trigger);
    const input = await screen.findByRole('combobox');
    await userEvent.keyboard('{ArrowDown}');
    await expect(input.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1].id);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(args.onOpenChange).toHaveBeenCalledWith('tidy');
    await expect(trigger).toHaveFocus();
    await userEvent.click(trigger);
    await expect(await screen.findByRole('group', { name: 'Recent' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
  },
};

export const Empty: Story = {
  render: () => <Demo />,
  play: async () => {
    const input = await screen.findByRole('combobox');
    await userEvent.type(input, 'xq');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No matching commands'), {
      timeout: 2000,
    });
  },
};

/** Quick add: a preview row for entries typed in the bar. */
export const QuickAdd: Story = {
  render: () => (
    <CommandBar
      open
      onOpenChange={() => {}}
      hotkey={false}
      storage={memoryStorage()}
      mac
      commands={[{ id: 'sticky', label: 'New sticky', group: 'Board', shortcut: 'n' }]}
      quickAdd={{
        parse: (q) => (q.length > 2 ? { summary: `Task: ${q}` } : null),
        onSubmit: () => {},
        label: 'Add a task',
      }}
    />
  ),
  play: async () => {
    const input = await screen.findByRole('combobox');
    await userEvent.type(input, 'call the printer');
    await expect(screen.getAllByRole('option')[0]).toHaveTextContent('Add a task');
  },
};

export const Phone: Story = { render: () => <Demo />, globals: { viewport: { value: 'phone' } } };
