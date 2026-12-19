// Swap fixtures: jody-app's usage of the overlay and shortcut symbols, recreated with the exact props it passes, but
// importing from jody-kit. Logic copied from jody-app extension/src/newtab/settings/bits.jsx (Dialog, ConfirmDialog,
// useRaiseOverlays, the Escape shield), settings/Settings.jsx (the full-screen sheet host), org/OrgPanel.jsx (dialog
// call sites) and commands/Commands.jsx (CommandBar with async providers). Synthetic data only.
import { useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { Button } from 'jody-kit/primitives';
import { Confirm, Modal, useOverlayLayer } from 'jody-kit/overlays';
import { CommandBar } from 'jody-kit/shortcuts';

// ---- bits.jsx, as written -------------------------------------------------------------------------------------------

/** Jody purple primary action (kit Button with the board's accent). */
export function Primary({ className = '', ...p }: ComponentProps<typeof Button>) {
  return (
    <Button
      variant="primary"
      className={`!border-transparent !bg-jody !text-white hover:!bg-jody-ink ${className}`}
      {...p}
    />
  );
}

/**
 * The board's chrome sits at z 50 to 90 while kit dialogs start at z 50 and grow by 10 per layer. A full-screen sheet
 * calls this so the dialogs it opens stack above it (four placeholder layers put the next dialog at z 90).
 */
export function useRaiseOverlays(active = true) {
  useOverlayLayer(active);
  useOverlayLayer(active);
  useOverlayLayer(active);
  useOverlayLayer(active);
}

// ---- Escape shield ----
// The app's global Escape handler closes the whole settings sheet. While a dialog is open on top of it, Escape should
// close only the dialog. This capture listener claims the key for the topmost nested dialog.
const nested: Array<() => void> = [];
let shieldOn = false;
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !nested.length) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  nested[nested.length - 1]();
}
function useShield(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return undefined;
    nested.push(close);
    if (!shieldOn) {
      window.addEventListener('keydown', onKey, true);
      shieldOn = true;
    }
    return () => {
      const i = nested.lastIndexOf(close);
      if (i >= 0) nested.splice(i, 1);
      if (!nested.length) {
        window.removeEventListener('keydown', onKey, true);
        shieldOn = false;
      }
    };
  }, [open, close]);
}

type ModalProps = ComponentProps<typeof Modal>;
type ConfirmProps = ComponentProps<typeof Confirm>;

/** kit Modal that owns Escape while it is open above the settings sheet. */
export function Dialog({ open, onClose, ...p }: ModalProps) {
  useShield(open, onClose);
  return <Modal open={open} onClose={onClose} closeOnEscape={false} {...p} />;
}
/** kit Confirm with the same Escape behavior. */
export function ConfirmDialog({ open, onClose, ...p }: ConfirmProps) {
  useShield(open, onClose);
  return <Confirm open={open} onClose={onClose} {...p} />;
}

// ---- Settings.jsx host: z 80 sheet, raised overlays, window bubble Escape closes the whole sheet ------------------

export function SettingsHost({ onClose, children }: { onClose?: () => void; children?: ReactNode }) {
  useRaiseOverlays(true);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-label="Settings"
      data-nodrag
      className="fixed inset-0 z-[80] flex bg-paper-2/95 backdrop-blur-sm"
    >
      <main className="min-w-0 flex-1 overflow-y-auto px-10 py-8">{children}</main>
    </div>
  );
}

/** Settings.jsx:237, the purge confirm. */
export function PurgeSection({ onPurge }: { onPurge: () => void | Promise<unknown> }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Button onClick={() => setConfirm(true)}>Delete all data</Button>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete everything?"
        confirmLabel="Delete"
        danger
        requireText="DELETE"
        onConfirm={onPurge}
        body="Your board, notes and keys are removed from this device. This cannot be undone."
      />
    </>
  );
}

/** OrgPanel.jsx:104 to 110: a Dialog with a Primary footer, a nested approve Confirm, and a danger leave Confirm. */
export function OrgFlows({
  onApprove,
  onLeave,
}: {
  onApprove: () => Promise<unknown>;
  onLeave: () => void | Promise<unknown>;
}) {
  const [invite, setInvite] = useState(false);
  const [approve, setApprove] = useState(false);
  const [leave, setLeave] = useState(false);
  return (
    <>
      <Button onClick={() => setInvite(true)}>Invite people</Button>
      <Button onClick={() => setLeave(true)}>Leave organization</Button>
      <Dialog
        open={invite}
        onClose={() => setInvite(false)}
        title="Invite people"
        footer={<Primary onClick={() => setApprove(true)}>Send invites</Primary>}
      >
        <label className="block text-[13px] text-ink-2">
          Emails
          <input
            aria-label="Emails"
            className="mt-1 w-full rounded-lg border border-line px-2 py-1"
            defaultValue="avery@example.com"
          />
        </label>
      </Dialog>
      <ConfirmDialog
        open={approve}
        onClose={() => setApprove(false)}
        title="Approve this request?"
        confirmLabel="Approve"
        body="Riley Chen gets access to the team board."
        onConfirm={onApprove}
      />
      <ConfirmDialog
        open={leave}
        onClose={() => setLeave(false)}
        title="Leave the organization?"
        danger
        confirmLabel="Leave"
        body="You lose access to shared boards."
        onConfirm={onLeave}
      />
    </>
  );
}

// ---- Commands.jsx ---------------------------------------------------------------------------------------------------

export interface CommandsLog {
  (event: string): void;
}

/** Commands.jsx with synthetic handlers and a local note store. Mounted only while open, as in commands/index.jsx. */
export function Commands({
  open,
  onClose,
  log,
  notes,
}: {
  open: boolean;
  onClose?: () => void;
  log: CommandsLog;
  notes: string[];
}) {
  const [recipes] = useState([{ key: 'weather', name: 'Weather', description: 'Forecast for a city' }]);
  const commands = useMemo(
    () => [
      { id: 'sticky', label: 'New sticky', group: 'Board', shortcut: 'n', onSelect: () => log('sticky') },
      { id: 'tidy', label: 'Tidy the board', group: 'Board', onSelect: () => log('tidy') },
      { id: 'focus', label: 'Switch Planning or Focus', group: 'Board', shortcut: 'f', onSelect: () => log('focus') },
      { id: 'list', label: 'Switch canvas or list', group: 'Board', shortcut: 'l', onSelect: () => log('list') },
      { id: 'shy', label: 'Show or hide hidden things', group: 'Board', shortcut: 's', onSelect: () => log('shy') },
      {
        id: 'demo-plan',
        label: 'Demo: plan a goal',
        group: 'Jody tasks',
        keywords: ['demo', 'plan', 'goal'],
        onSelect: () => log('demo-plan'),
      },
      { id: 'settings', label: 'Open settings', group: 'Jody', shortcut: ',', onSelect: () => log('settings') },
      {
        id: 'setup',
        label: 'Set up my board',
        group: 'Jody',
        keywords: ['arrange', 'start'],
        onSelect: () => log('setup'),
      },
      ...recipes.map((r) => ({
        id: `w-${r.key}`,
        label: `Add widget: ${r.name}`,
        group: 'Widgets',
        keywords: ['widget', r.key],
        sub: r.description,
        onSelect: () => log(`widget:${r.key}`),
      })),
    ],
    [recipes, log],
  );
  const providers = useMemo(
    () => [
      {
        id: 'ask',
        group: 'Ask Jody',
        minLength: 3,
        search: async (q: string) => [
          { id: `ask-${q}`, label: `Ask Jody: ${q}`, onSelect: () => log(`ask:${q}`) },
          { id: `widget-${q}`, label: `Make a widget: ${q}`, onSelect: () => log(`make:${q}`) },
        ],
      },
      {
        id: 'local',
        group: 'Your notes',
        minLength: 2,
        search: async (q: string) => {
          const t = q.toLowerCase();
          return notes
            .filter((n) => n.toLowerCase().includes(t))
            .map((n, i) => ({
              id: `note-${i}`,
              label: n.slice(0, 80),
              sub: 'On your board',
              onSelect: () => log(`note:${n}`),
            }))
            .slice(0, 8);
        },
      },
    ],
    [log, notes],
  );
  if (!open) return null;
  return (
    <CommandBar
      commands={commands}
      providers={providers}
      open={open}
      onOpenChange={(o) => !o && onClose?.()}
      hotkey={false}
      placeholder="Ask Jody, add a widget, search your notes"
    />
  );
}

/** A launcher around Commands, as the dock and keyboard.js open it. */
export function CommandsLauncher({ log, notes }: { log: CommandsLog; notes: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Search</button>
      <Commands open={open} onClose={() => setOpen(false)} log={log} notes={notes} />
    </>
  );
}
