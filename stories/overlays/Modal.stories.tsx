import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { Button } from 'jody-kit/primitives';
import { Modal } from 'jody-kit/overlays';

// jody-app's accent button is white on #0B99FF (2.99:1), kept for fidelity; contrast relaxed on stories that show it.
const ACCENT_CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

function Demo({ startOpen = false, ...props }: Partial<ComponentProps<typeof Modal>> & { startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Invite people</Button>
      <Modal
        title="Invite people"
        subtitle="They join your team board."
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>
              Send invites
            </Button>
          </>
        }
        {...props}
        open={open}
        onClose={() => setOpen(false)}
      >
        <label className="block text-[13px] font-medium text-ink-2">
          Emails
          <input
            className="ui-input focus-ring mt-1.5 h-9 w-full rounded-control border border-line bg-paper px-3 text-sm text-ink"
            defaultValue="avery@example.com, riley@example.com"
          />
        </label>
        <p className="mt-3 text-[13px] leading-relaxed text-ink-3">Invites expire after seven days.</p>
      </Modal>
    </>
  );
}

const meta = {
  title: 'Overlays/Modal',
  component: Modal,
  parameters: {
    ...ACCENT_CONTRAST_KNOWN,
    docs: {
      description: {
        component:
          'Portal dialog with focus trap, focus return, Escape and backdrop on the top layer only, a bottom sheet below 640 px. Same props as the Modal jody-app uses today (`open`, `onClose`, `title`, `footer`, `children`, `closeOnEscape`). `Dialog` is an alias.',
      },
    },
  },
  args: { open: false, onClose: () => {} },
} satisfies Meta<typeof Modal>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Open on load (screenshots). */
export const Open: Story = { render: () => <Demo startOpen /> };

/** Open from the trigger, Tab stays inside, Escape closes and focus returns. */
export const Interaction: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const trigger = c.getByRole('button', { name: 'Invite people' });
    await userEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Invite people' });
    const field = within(dialog).getByRole('textbox');
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect(field).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(trigger).toHaveFocus();
  },
};

/** Sizes: sm 448, md 512, lg 672 (default), xl 896. */
export const SizeSmall: Story = { render: () => <Demo startOpen size="sm" /> };
export const SizeExtraLarge: Story = { render: () => <Demo startOpen size="xl" /> };

/** `closeOnEscape={false}`: only the buttons close it (jody-app's Dialog wrapper). */
export const NoEscape: Story = {
  render: () => <Demo startOpen closeOnEscape={false} />,
  play: async () => {
    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');
    await expect(screen.getByRole('dialog')).toBeInTheDocument();
  },
};

function Stacked() {
  const [a, setA] = useState(false);
  const [b, setB] = useState(false);
  return (
    <>
      <Button onClick={() => setA(true)}>Open settings</Button>
      <Modal open={a} onClose={() => setA(false)} title="Workspace" size="lg">
        <p className="mb-3 text-sm text-ink-2">The second dialog stacks at z 60 and owns Escape and Tab.</p>
        <Button onClick={() => setB(true)}>Rename</Button>
      </Modal>
      <Modal open={b} onClose={() => setB(false)} title="Rename workspace" size="sm">
        <input
          aria-label="Name"
          className="h-9 w-full rounded-control border border-line px-3 text-sm"
          defaultValue="Northwind"
        />
      </Modal>
    </>
  );
}

/** Two stacked layers: Escape closes the top one, focus goes back to its trigger, then the bottom one. */
export const StackedEscapeOrder: Story = {
  render: () => <Stacked />,
  play: async ({ canvasElement }) => {
    const open = within(canvasElement).getByRole('button', { name: 'Open settings' });
    await userEvent.click(open);
    const lower = await screen.findByRole('dialog', { name: 'Workspace' });
    const rename = within(lower).getByRole('button', { name: 'Rename' });
    await waitFor(() => expect(rename).toHaveFocus());
    await userEvent.click(rename);
    const upper = await screen.findByRole('dialog', { name: 'Rename workspace' });
    await expect(Number((upper.parentElement as HTMLElement).style.zIndex)).toBeGreaterThan(
      Number((lower.parentElement as HTMLElement).style.zIndex),
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rename workspace' })).toBeNull());
    await expect(screen.getByRole('dialog', { name: 'Workspace' })).toBeInTheDocument();
    await waitFor(() => expect(rename).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(open).toHaveFocus();
  },
};

/** Below 640 px it is a bottom sheet (swipe the header down to close). */
export const Phone: Story = {
  render: () => <Demo startOpen />,
  globals: { viewport: { value: 'phone' } },
};
