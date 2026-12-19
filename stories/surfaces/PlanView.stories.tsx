import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { PlanView } from 'jody-kit/surfaces';
import { usePlanState } from './_data';

const TASKS = [
  { id: 't1', title: 'Summarize the board packet', stage: 'working' as const },
  { id: 't2', title: 'Draft reply to the vendor', stage: 'needs' as const },
  { id: 't3', title: 'Book the offsite venue', stage: 'review' as const },
  { id: 't4', title: 'File last month receipts', stage: 'done' as const },
];

function Aside() {
  return (
    <div className="rounded-2xl border border-line bg-paper p-4 text-[13px] text-ink-2 shadow-card">
      <b className="text-ink">Today</b>
      <p className="m-0 mt-1">Two meetings, one deadline.</p>
    </div>
  );
}

function Host({ adding = false, empty = false }: { adding?: boolean; empty?: boolean }) {
  const plan = usePlanState();
  return (
    <div className="h-[860px] overflow-hidden bg-paper-2">
      <PlanView
        className="h-full"
        inbox={empty ? [] : plan.inbox}
        quadrants={empty ? {} : plan.quadrants}
        tasks={empty ? [] : TASKS}
        aside={empty ? undefined : <Aside />}
        adding={adding}
        onMove={plan.move}
        onAction={(id, action) => (action === 'done' || action === 'undo' ? plan.toggleDone(id) : undefined)}
      />
    </div>
  );
}

// Fidelity values kept from jody-app: white on the accent blue (2.99:1) and ink-3 hints on the grey canvas (4.23:1). Only color-contrast is relaxed.
const CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Surfaces/PlanView',
  component: PlanView,
  args: { quadrants: {} },
  parameters: {
    ...CONTRAST_KNOWN,
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'The legacy Planning view from jody-app `focus/PlanView.jsx`: an inbox bar, the four quadrants, the "Jody takes care of it" lane and a side column. Cards drag between zones; Alt+1 to Alt+4 does the same from the keyboard.',
      },
    },
  },
} satisfies Meta<typeof PlanView>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { render: () => <Host /> };
export const Empty: Story = { render: () => <Host empty /> };
export const AddingCard: Story = { render: () => <Host adding /> };

export const MoveWithKeyboard: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const inbox = within(c.getByRole('region', { name: 'Inbox' }));
    const chip = inbox.getAllByRole('button')[0]!;
    const text = chip.textContent ?? '';
    chip.focus();
    await userEvent.keyboard('{Alt>}3{/Alt}');
    await expect(
      within(c.getByRole('region', { name: 'Eliminate' })).getByText(text.replace(/^(You|Jody)/, '')),
    ).toBeInTheDocument();
  },
};

export const MoveWithDrag: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const chip = within(c.getByRole('region', { name: 'Inbox' })).getAllByRole('button')[0]!;
    const text = (chip.textContent ?? '').replace(/^(You|Jody)/, '');
    const dataTransfer = new DataTransfer();
    // Real DragEvents: testing-library copies the dataTransfer, which would lose what dragstart stored.
    chip.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer }));
    c.getByRole('region', { name: 'Delegate' }).dispatchEvent(
      new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }),
    );
    await expect(await within(c.getByRole('region', { name: 'Delegate' })).findByText(text)).toBeInTheDocument();
  },
};

export const MarkDone: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const now = within(c.getByRole('region', { name: 'Do now' }));
    // :hover cannot be simulated here; the actions also show while the card holds focus.
    now.getAllByRole('article')[0]!.focus();
    await userEvent.click(now.getAllByRole('button', { name: 'Mark done' })[0]!);
    await expect(now.getAllByRole('button', { name: 'Undo' })).toHaveLength(2);
  },
};

export const Phone: Story = { render: () => <Host />, globals: { viewport: { value: 'phone' } } };
export const Tablet: Story = { render: () => <Host />, globals: { viewport: { value: 'tablet' } } };
