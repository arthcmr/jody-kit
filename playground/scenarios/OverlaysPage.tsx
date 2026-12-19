// Overlays and toasts: every overlay the kit has behind a button (dialog, confirm, side sheet, bottom sheet, popover,
// menu, command bar, lightbox) and a toaster with a queue and an undo action. Phones get the bottom sheet and action
// sheet variants the components pick themselves.
import { useMemo, useState } from 'react';
import { Info, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from 'jody-kit/primitives';
import { BottomSheet, Confirm, Menu, Modal, Popover, Sheet, Tooltip } from 'jody-kit/overlays';
import { Toaster, createToaster } from 'jody-kit/feedback';
import { CommandBar, memoryStorage, type CommandItem, type CommandProvider } from 'jody-kit/shortcuts';

const NOTES = ['Seed round notes', 'Beta launch plan', 'Pricing for the team plan', 'Weekly review'];
const providers: CommandProvider[] = [
  {
    id: 'local',
    group: 'Your notes',
    minLength: 2,
    search: async (q) =>
      NOTES.filter((n) => n.toLowerCase().includes(q.toLowerCase())).map((n, i) => ({
        id: `n${i}`,
        label: n,
        sub: 'On your board',
      })),
  },
];

export function OverlaysPage() {
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [side, setSide] = useState(false);
  const [bottom, setBottom] = useState(false);
  const [bar, setBar] = useState(false);
  const [log, setLog] = useState('Nothing run yet');
  const toaster = useMemo(() => createToaster({ max: 3 }), []);
  const storage = useMemo(() => memoryStorage(), []);
  const commands = useMemo<CommandItem[]>(
    () => [
      { id: 'sticky', label: 'New sticky', group: 'Board', shortcut: 'n', onSelect: () => setLog('Ran: new sticky') },
      { id: 'tidy', label: 'Tidy the board', group: 'Board', onSelect: () => setLog('Ran: tidy the board') },
      {
        id: 'settings',
        label: 'Open settings',
        group: 'Jody',
        shortcut: ',',
        onSelect: () => setLog('Ran: open settings'),
      },
    ],
    [],
  );
  let n = 0;
  const showToast = () => {
    n += 1;
    toaster.toast({
      title: 'Page deleted',
      body: 'It stays in the archive for 30 days.',
      duration: Infinity,
      action: { label: 'Undo', onClick: () => setLog('Ran: undo delete') },
    });
  };

  return (
    <main data-pg="overlays" className="min-h-full bg-paper-2 px-3 py-4 sm:px-6">
      <div className="mx-auto flex max-w-[860px] flex-col gap-5">
        <header>
          <h1 className="text-[22px] font-semibold text-ink">Overlays and toasts</h1>
          <p className="text-[13px] text-ink-3" role="status" data-pg="overlay-log">
            {log}
          </p>
        </header>
        <section aria-label="Overlays" className="flex flex-wrap gap-2 rounded-2xl bg-paper p-4 shadow-card">
          <Button onClick={() => setDialog(true)}>Open dialog</Button>
          <Button onClick={() => setConfirm(true)}>Ask to confirm</Button>
          <Button onClick={() => setSide(true)}>Open side sheet</Button>
          <Button onClick={() => setBottom(true)}>Open bottom sheet</Button>
          <Button onClick={() => setBar(true)} kbd="⌘K">
            Command bar
          </Button>
          <Popover title="Timer" trigger={(p) => <Button {...p}>Popover</Button>}>
            {({ close }) => (
              <div className="flex w-56 flex-col gap-2 p-1">
                <p className="text-[13px] text-ink-2">25 minutes, then a break.</p>
                <Button variant="primary" onClick={close}>
                  Start
                </Button>
              </div>
            )}
          </Popover>
          <Menu
            label="Menu"
            items={[
              { label: 'Refresh', icon: <RefreshCw size={15} />, kbd: 'R', onSelect: () => setLog('Ran: refresh') },
              { label: 'Details', icon: <Info size={15} />, onSelect: () => setLog('Ran: details') },
              '-',
              { label: 'Remove', icon: <Trash2 size={15} />, danger: true, onSelect: () => setLog('Ran: remove') },
            ]}
          />
          <Tooltip content="Refresh now">
            <Button aria-label="Refresh">
              <RefreshCw size={16} />
            </Button>
          </Tooltip>
        </section>
        <section aria-label="Toasts" className="flex flex-wrap gap-2 rounded-2xl bg-paper p-4 shadow-card">
          <Button onClick={showToast}>Show a toast</Button>
          <Button onClick={() => toaster.toast({ title: 'Board exported', tone: 'success' })}>Success toast</Button>
          <Button
            onClick={() => toaster.toast({ title: 'Could not sync', body: 'Will retry in a minute.', tone: 'error' })}
          >
            Error toast
          </Button>
          <Button variant="ghost" onClick={() => toaster.clear()}>
            Clear toasts
          </Button>
        </section>
      </div>

      <Modal
        open={dialog}
        onClose={() => setDialog(false)}
        title="Invite people"
        subtitle="They join your team board."
        footer={
          <>
            <Button onClick={() => setDialog(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                setDialog(false);
                setLog('Ran: send invites');
              }}
            >
              Send invites
            </Button>
          </>
        }
      >
        <input
          aria-label="Email"
          className="h-9 w-full rounded-control border border-line bg-paper px-3 text-sm"
          defaultValue="riley@example.com"
        />
      </Modal>
      <Confirm
        open={confirm}
        title="Approve this request?"
        body="Riley Chen gets access to the team board."
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          setLog('Ran: approved');
        }}
      />
      <Sheet open={side} onClose={() => setSide(false)} title="Details" subtitle="Sticky note">
        <div className="divide-y divide-line-2">
          {['Theme', 'Accent', 'Card look', 'Reduce motion'].map((l) => (
            <div key={l} className="flex min-h-[52px] items-center justify-between py-3">
              <span className="text-[13.5px] font-medium text-ink">{l}</span>
              <span className="text-[12.5px] text-ink-3">Default</span>
            </div>
          ))}
        </div>
      </Sheet>
      <BottomSheet open={bottom} onClose={() => setBottom(false)} title="Sticky note" maxHeight="70dvh">
        <div className="flex flex-col pb-2">
          {['Pin', 'Duplicate', 'Archive', 'Delete'].map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => {
                setBottom(false);
                setLog(`Ran: ${a.toLowerCase()}`);
              }}
              className="h-12 rounded-lg px-3 text-left text-[15px] text-ink hover:bg-paper-3"
            >
              {a}
            </button>
          ))}
        </div>
      </BottomSheet>
      <CommandBar
        commands={commands}
        providers={providers}
        open={bar}
        onOpenChange={setBar}
        hotkey="mod+k"
        storage={storage}
        mac
        placeholder="Ask Jody, add a widget, search your notes"
      />
      <Toaster toaster={toaster} max={3} />
    </main>
  );
}
