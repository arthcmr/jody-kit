import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import { Button } from 'jody-kit/primitives';
import { Confirm } from 'jody-kit/overlays';

const ACCENT_CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

function Demo({
  startOpen = false,
  label = 'Open',
  ...props
}: Partial<ComponentProps<typeof Confirm>> & { startOpen?: boolean; label?: string }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{label}</Button>
      <Confirm
        title="Approve this request?"
        body="Riley Chen gets access to the team board."
        onConfirm={() => {}}
        {...props}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const meta = {
  title: 'Overlays/Confirm',
  component: Confirm,
  parameters: ACCENT_CONTRAST_KNOWN,
  args: { open: false, onClose: () => {}, onConfirm: () => {}, title: 'Confirm' },
} satisfies Meta<typeof Confirm>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { render: () => <Demo startOpen confirmLabel="Approve" /> };

export const Danger: Story = {
  render: () => (
    <Demo
      startOpen
      title="Leave the organization?"
      body="You lose access to shared boards."
      danger
      confirmLabel="Leave"
    />
  ),
};

/** `requireText`: case sensitive, Enter submits once it matches. */
export const RequireText: Story = {
  render: (args) => (
    <Demo
      label="Delete all data"
      title="Delete everything?"
      body="Your board, notes and keys are removed from this device."
      danger
      confirmLabel="Delete"
      requireText="DELETE"
      onConfirm={args.onConfirm}
    />
  ),
  args: { onConfirm: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Delete all data' }));
    const field = await screen.findByLabelText('Type DELETE to confirm');
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.type(field, 'delete{Enter}');
    await expect(args.onConfirm).not.toHaveBeenCalled();
    await expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    await userEvent.clear(field);
    await userEvent.type(field, 'DELETE{Enter}');
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
  },
};

/** Async: busy state with a spinner while the promise runs; Cancel is disabled; a rejection keeps it open. */
export const AsyncBusy: Story = {
  render: () => (
    <Demo label="Approve" confirmLabel="Approve" onConfirm={() => new Promise((r) => setTimeout(r, 1200))} />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('dialog');
    const approve = within(dialog).getByRole('button', { name: 'Approve' });
    await userEvent.click(approve);
    await expect(approve).toHaveAttribute('aria-busy', 'true');
    await expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), { timeout: 3000 });
  },
};

export const AsyncRejects: Story = {
  render: () => <Demo startOpen confirmLabel="Retry" onConfirm={() => Promise.reject(new Error('Offline'))} />,
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Retry' })).not.toHaveAttribute('aria-busy'));
    await expect(screen.getByRole('dialog')).toBeInTheDocument();
  },
};
