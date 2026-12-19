import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { Button } from 'jody-kit/primitives';
import { BottomSheet, Modal, Sheet } from 'jody-kit/overlays';

const TABS = [
  'Account',
  'Models and keys',
  'Connectors',
  'Interruptions',
  'Privacy and data',
  'Appearance',
  'Shortcuts',
];

function Rows() {
  return (
    <div className="divide-y divide-line-2">
      {['Theme', 'Accent', 'Card look', 'Reduce motion'].map((l) => (
        <div key={l} className="flex min-h-[52px] items-center justify-between py-3">
          <span className="text-[13.5px] font-medium text-ink">{l}</span>
          <span className="text-[12.5px] text-ink-3">Default</span>
        </div>
      ))}
    </div>
  );
}

function Demo({ startOpen = false, ...p }: Partial<ComponentProps<typeof Sheet>> & { startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      <Sheet title="Details" subtitle="Sticky note" {...p} open={open} onClose={() => setOpen(false)}>
        <Rows />
      </Sheet>
    </>
  );
}

const meta = {
  title: 'Overlays/Sheet',
  component: Sheet,
  args: { open: false, onClose: () => {} },
  parameters: {
    docs: {
      description: {
        component:
          'Side panel (`left`, `right`), `bottom` sheet or `full` screen (the settings sheet: `fixed inset-0 bg-paper-2/95 backdrop-blur-sm`). `Drawer` is the right side alias. `floor={80}` puts the full sheet at z 80 so dialogs it opens land at 90.',
      },
    },
  },
} satisfies Meta<typeof Sheet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Right: Story = { render: () => <Demo startOpen side="right" /> };
export const Left: Story = { render: () => <Demo startOpen side="left" title="Filters" subtitle={undefined} /> };
export const Bottom: Story = { render: () => <Demo startOpen side="bottom" title="Share" /> };

function SettingsDemo() {
  const [tab, setTab] = useState('Appearance');
  const [open, setOpen] = useState(true);
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Settings</Button>
      <Sheet
        side="full"
        open={open}
        onClose={() => setOpen(false)}
        floor={80}
        title={tab}
        labels={{ close: 'Close settings' }}
        nav={
          <>
            <div className="mb-4 px-3 text-[18px] font-semibold tracking-[-0.02em] text-ink">Settings</div>
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`block w-full rounded-lg px-3 py-1.5 text-left text-[13.5px] ${t === tab ? 'bg-paper-3 font-medium text-ink' : 'text-ink-2 hover:bg-paper-3/60'}`}
              >
                {t}
              </button>
            ))}
          </>
        }
      >
        <Rows />
        <div className="mt-6">
          <Button onClick={() => setConfirm(true)}>Reset appearance</Button>
        </div>
      </Sheet>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Reset appearance?" size="sm">
        <p className="text-sm text-ink-2">Theme, accent and card look go back to the defaults.</p>
      </Modal>
    </>
  );
}

/** The settings sheet look. A dialog opened from it lands at z 90 and Escape closes the dialog first. */
export const FullSettings: Story = {
  render: () => <SettingsDemo />,
  play: async () => {
    const sheet = await screen.findByRole('dialog', { name: 'Appearance' });
    await expect(sheet.style.zIndex).toBe('80');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Reset appearance' }));
    const dlg = await screen.findByRole('dialog', { name: 'Reset appearance?' });
    await expect((dlg.parentElement as HTMLElement).style.zIndex).toBe('90');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Reset appearance?' })).toBeNull());
    await expect(screen.getByRole('dialog', { name: 'Appearance' })).toBeInTheDocument();
  },
};

export const Interaction: Story = {
  render: () => <Demo side="right" />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: 'Open' });
    await userEvent.click(trigger);
    const panel = await screen.findByRole('dialog', { name: 'Details' });
    await waitFor(() => expect(panel).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(trigger).toHaveFocus();
  },
};

function BottomDemo() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Actions</Button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Sticky note" maxHeight="70dvh">
        <div className="flex flex-col pb-2">
          {['Pin', 'Duplicate', 'Archive', 'Delete'].map((a) => (
            <button key={a} className="h-12 rounded-lg px-3 text-left text-[15px] text-ink hover:bg-paper-3">
              {a}
            </button>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}

/** BottomSheet: drag the handle down past 80 px to dismiss. */
export const BottomSheetPhone: Story = { render: () => <BottomDemo />, globals: { viewport: { value: 'phone' } } };
