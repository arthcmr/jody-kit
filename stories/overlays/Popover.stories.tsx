import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { Button } from 'jody-kit/primitives';
import { Popover } from 'jody-kit/overlays';

function TimerBody({ close }: { close: () => void }) {
  return (
    <div className="flex flex-col gap-2 p-1">
      <div className="text-[12px] font-semibold text-ink-3">Focus timer</div>
      <div className="flex gap-2">
        {['15 min', '25 min', '50 min'].map((m) => (
          <Button key={m} size="sm" onClick={close}>
            {m}
          </Button>
        ))}
      </div>
    </div>
  );
}

const meta = {
  title: 'Overlays/Popover',
  component: Popover,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Anchored panel with the board look (`.jd-pop`: fixed, radius 14, border pline, padding 8, min width 240). Flips and shifts to stay on screen; Escape and outside press close the top layer only.',
      },
    },
  },
} satisfies Meta<typeof Popover>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {
  render: () => (
    <Popover defaultOpen title="Timer" trigger={(p) => <Button {...p}>Timer</Button>}>
      {({ close }) => <TimerBody close={close} />}
    </Popover>
  ),
};

export const Interaction: Story = {
  render: () => (
    <Popover title="Timer" trigger={(p) => <Button {...p}>Timer</Button>}>
      {({ close }) => <TimerBody close={close} />}
    </Popover>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: 'Timer' });
    await userEvent.click(trigger);
    const pop = await screen.findByRole('dialog', { name: 'Timer' });
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(within(pop).getByRole('button', { name: '15 min' })).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(trigger).toHaveFocus();
    await userEvent.click(trigger);
    await screen.findByRole('dialog');
    await userEvent.click(canvasElement.ownerDocument.body);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  },
};

function Placements() {
  const refs = {
    top: useRef<HTMLButtonElement>(null),
    right: useRef<HTMLButtonElement>(null),
    bottom: useRef<HTMLButtonElement>(null),
    left: useRef<HTMLButtonElement>(null),
  };
  return (
    <div className="grid grid-cols-2 gap-x-64 gap-y-40 p-16">
      {(Object.keys(refs) as Array<keyof typeof refs>).map((side) => (
        <div key={side}>
          <Button ref={refs[side]}>{side}</Button>
          <Popover
            open
            anchor={refs[side]}
            placement={side}
            aria-label={side}
            trapFocus={false}
            closeOnOutsidePress={false}
            closeOnEscape={false}
          >
            <p className="text-sm text-ink-2">Placed {side}</p>
          </Popover>
        </div>
      ))}
    </div>
  );
}

/** Each placement, kept open. */
export const AllPlacements: Story = { render: () => <Placements /> };

function Nested() {
  const [outer, setOuter] = useState(false);
  const [inner, setInner] = useState(false);
  const a = useRef<HTMLButtonElement>(null);
  const b = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button ref={a} onClick={() => setOuter(true)}>
        Link
      </Button>
      <Popover open={outer} onOpenChange={setOuter} anchor={a} aria-label="Edit link">
        <div className="flex flex-col gap-2">
          <input
            aria-label="Address"
            className="h-9 rounded-control border border-line px-3 text-sm"
            defaultValue="https://example.org"
          />
          <Button ref={b} onClick={() => setInner(true)}>
            More options
          </Button>
        </div>
      </Popover>
      <Popover open={inner} onOpenChange={setInner} anchor={b} placement="right-start" aria-label="Options">
        <Button>Open in new tab</Button>
      </Popover>
    </>
  );
}

/** Two stacked popovers: Escape closes the inner one, then the outer one. */
export const NestedEscapeOrder: Story = {
  render: () => <Nested />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Link' }));
    const outer = await screen.findByRole('dialog', { name: 'Edit link' });
    await userEvent.click(within(outer).getByRole('button', { name: 'More options' }));
    await screen.findByRole('dialog', { name: 'Options' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Options' })).toBeNull());
    await expect(screen.getByRole('dialog', { name: 'Edit link' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit link' })).toBeNull());
  },
};
