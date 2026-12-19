import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Button } from 'jody-kit/primitives';
import { Toaster, createToaster, toast, type ToasterPlacement, type ToastOptions } from 'jody-kit/feedback';
import { INLINE_STACK, manualClock } from './_helpers';

const meta = {
  title: 'Feedback/Toaster',
  component: Toaster,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Dark pills at the bottom center, 100px up (jody-app `Toasts`). `toast()` works with no provider through a small module-level queue; `createToaster()` gives an isolated one. Tones add a leading glyph only.',
      },
    },
  },
} satisfies Meta<typeof Toaster>;
export default meta;
type Story = StoryObj<typeof meta>;

const frame = 'min-h-[420px] p-6';

/** Several toasts shown at once, stacked inline so they can be compared. */
function Stack({ items, max = 10 }: { items: ToastOptions[]; max?: number }) {
  const toaster = useMemo(() => {
    const t = createToaster({ max });
    items.forEach((o) => t.toast({ duration: Infinity, ...o }));
    return t;
  }, [items, max]);
  return <Toaster toaster={toaster} max={max} style={INLINE_STACK} />;
}

export const Default: Story = {
  render: () => {
    const Demo = () => {
      const [n, setN] = useState(0);
      return (
        <div className={frame}>
          <Button
            onClick={() => {
              setN(n + 1);
              toast({ title: `Page ${n + 1} deleted`, body: 'It stays in the archive for 30 days.' });
            }}
          >
            Show a toast
          </Button>
          <Toaster />
        </div>
      );
    };
    return <Demo />;
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Show a toast' }));
    expect(await c.findByText('Page 1 deleted')).toBeInTheDocument();
    toast.clear();
  },
};

export const Tones: Story = {
  render: () => (
    <div className={frame}>
      <Stack
        items={[
          { title: 'Saved to this device', body: 'Default: the Jody icon.' },
          { title: 'Board exported', tone: 'success' },
          { title: 'Could not reach the server', body: 'Check your connection and try again.', tone: 'error' },
          { title: 'Jody is working in the background', tone: 'info' },
        ]}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    expect(await c.findByRole('alert')).toHaveTextContent('Could not reach the server');
    expect(c.getByRole('status', { name: 'Notifications' })).toHaveAttribute('aria-live', 'polite');
  },
};

export const WithAction: Story = {
  render: () => (
    <div className={frame}>
      <Stack
        items={[
          { title: 'Card removed', action: { label: 'Undo', onClick: () => {} } },
          {
            title: 'Archived 3 cards',
            body: 'They are hidden from the board.',
            tone: 'success',
            action: { label: 'Undo', onClick: () => {} },
          },
        ]}
      />
    </div>
  ),
};

const onUndo = fn();

export const UndoFires: Story = {
  name: 'Action fires and dismisses',
  render: () => {
    onUndo.mockClear();
    const toaster = createToaster();
    toaster.toast({ title: 'Card removed', action: { label: 'Undo', onClick: onUndo } });
    return (
      <div className={frame}>
        <Toaster toaster={toaster} style={INLINE_STACK} />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(c.queryByText('Card removed')).not.toBeInTheDocument());
  },
};

let autoClock = manualClock();

export const AutoDismiss: Story = {
  name: 'Auto-dismiss (manual clock)',
  render: () => {
    autoClock = manualClock();
    const toaster = createToaster({ clock: autoClock });
    toaster.toast({ title: 'Gone in five seconds', duration: 5000 });
    return (
      <div className={frame}>
        <Toaster toaster={toaster} style={INLINE_STACK} />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    expect(await c.findByText('Gone in five seconds')).toBeInTheDocument();
    autoClock.advance(4999);
    expect(c.getByText('Gone in five seconds')).toBeInTheDocument();
    autoClock.advance(1);
    await waitFor(() => expect(c.queryByText('Gone in five seconds')).not.toBeInTheDocument());
  },
};

let hoverClock = manualClock();

export const PauseOnHover: Story = {
  name: 'Pauses on hover (manual clock)',
  render: () => {
    hoverClock = manualClock();
    const toaster = createToaster({ clock: hoverClock });
    toaster.toast({ title: 'Hover keeps me here', duration: 3000 });
    return (
      <div className={frame}>
        <Toaster toaster={toaster} style={INLINE_STACK} />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const t = await c.findByText('Hover keeps me here');
    await userEvent.hover(t);
    hoverClock.advance(10000);
    expect(c.getByText('Hover keeps me here')).toBeInTheDocument();
    await userEvent.unhover(t);
    hoverClock.advance(3000);
    await waitFor(() => expect(c.queryByText('Hover keeps me here')).not.toBeInTheDocument());
  },
};

export const Queue: Story = {
  name: 'Queue (max 3 visible)',
  render: () => {
    const Demo = () => {
      const toaster = useMemo(() => createToaster({ max: 3 }), []);
      const [n, setN] = useState(0);
      return (
        <div className={frame}>
          <div className="mb-4 flex gap-2">
            <Button
              onClick={() => {
                setN(n + 1);
                toaster.toast({ title: `Toast ${n + 1}`, duration: Infinity });
              }}
            >
              Add toast
            </Button>
            <Button onClick={() => toaster.clear()}>Clear</Button>
          </div>
          <Toaster toaster={toaster} style={INLINE_STACK} />
        </div>
      );
    };
    return <Demo />;
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const add = c.getByRole('button', { name: 'Add toast' });
    for (let i = 0; i < 5; i++) await userEvent.click(add);
    expect(await c.findByText('Toast 3')).toBeInTheDocument();
    expect(c.queryByText('Toast 4')).not.toBeInTheDocument();
    await userEvent.click(c.getAllByRole('button', { name: 'Dismiss' })[0]!);
    expect(await c.findByText('Toast 4')).toBeInTheDocument();
  },
};

const PLACEMENTS: ToasterPlacement[] = [
  'bottom-center',
  'bottom-left',
  'bottom-right',
  'top-center',
  'top-left',
  'top-right',
];

export const Placements: Story = {
  render: () => {
    const Demo = () => {
      const [p, setP] = useState<ToasterPlacement>('bottom-center');
      const toaster = useMemo(() => {
        const t = createToaster();
        t.toast({ title: 'Placed', body: 'Pick another placement.', duration: Infinity });
        return t;
      }, []);
      return (
        <div className={frame}>
          <div className="flex flex-wrap gap-2">
            {PLACEMENTS.map((x) => (
              <Button key={x} variant={x === p ? 'ink' : 'secondary'} size="sm" onClick={() => setP(x)}>
                {x}
              </Button>
            ))}
          </div>
          <Toaster toaster={toaster} placement={p} />
        </div>
      );
    };
    return <Demo />;
  },
};

export const Persistent: Story = {
  name: 'Duration Infinity',
  render: () => (
    <div className={frame}>
      <Stack items={[{ title: 'Stays until you close it', body: 'duration: Infinity', tone: 'info' }]} />
    </div>
  ),
};

export const EscapeDismissesNewest: Story = {
  name: 'Esc dismisses the newest',
  render: () => (
    <div className={frame}>
      <Stack items={[{ title: 'Older' }, { title: 'Newer' }]} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.tab();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(c.queryByText('Newer')).not.toBeInTheDocument());
    expect(c.getByText('Older')).toBeInTheDocument();
  },
};
