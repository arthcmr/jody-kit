import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useRef } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Button } from 'jody-kit/primitives';
import { Bubble, Bubbles, createBubbles } from 'jody-kit/feedback';
import { INLINE_STACK, manualClock } from './_helpers';

const meta = {
  title: 'Feedback/Bubble',
  component: Bubble,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          "Jody's reply bubbles (jody-app `Bubbles`). `<Bubble>` is presentational; `<Bubbles store>` renders a `createBubbles()` store, bottom right above the dock by default, or above any anchor element.",
      },
    },
  },
} satisfies Meta<typeof Bubble>;
export default meta;
type Story = StoryObj<typeof meta>;

const wrap = 'w-[380px] max-w-full';

export const Default: Story = {
  args: { text: 'I moved the three launch cards into the Now section.', onClose: fn() },
  render: (args) => (
    <div className={wrap}>
      <Bubble {...args} />
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Dismiss' }));
    expect(args.onClose).toHaveBeenCalledOnce();
  },
};

export const Thinking: Story = {
  render: () => (
    <div className={wrap}>
      <Bubble />
    </div>
  ),
  play: async ({ canvasElement }) => {
    expect(within(canvasElement).getByRole('img', { name: 'Jody is thinking' })).toBeInTheDocument();
  },
};

export const Streaming: Story = {
  render: () => (
    <div className={wrap}>
      <Bubble text="Looking at your week. You have two meetings on Tuesday and" streaming onClose={() => {}} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    expect(within(canvasElement).queryByRole('button')).not.toBeInTheDocument();
  },
};

export const ErrorStatus: Story = {
  name: 'Error',
  render: () => (
    <div className={wrap}>
      <Bubble status="error" text="I could not reach the model. Try again in a moment." onClose={() => {}} />
    </div>
  ),
};

export const LongScrolls: Story = {
  name: 'Long text (scrolls at 40vh)',
  render: () => (
    <div className={wrap}>
      <Bubble
        text={Array.from({ length: 40 }, (_, i) => `Step ${i + 1}: move one card and check the result.`).join('\n')}
        onClose={() => {}}
      />
    </div>
  ),
};

export const MarkdownReply: Story = {
  render: () => (
    <div className={wrap}>
      <Bubble markdown text={'**Done.** I added:\n- a **Launch** section\n- two `sticky` notes'} onClose={() => {}} />
    </div>
  ),
};

let streamClock = manualClock();

export const StackStreaming: Story = {
  name: 'Stack (store: say, update, dismiss)',
  parameters: { layout: 'fullscreen' },
  render: () => {
    const Demo = () => {
      streamClock = manualClock();
      const store = useMemo(() => createBubbles({ clock: streamClock }), []);
      const idRef = useRef('');
      return (
        <div className="min-h-[360px] p-6">
          <div className="flex gap-2">
            <Button onClick={() => (idRef.current = store.say('', { streaming: true }))}>Start reply</Button>
            <Button onClick={() => store.update(idRef.current, (b) => ({ text: b.text + 'Sorted. ' }))}>
              Add words
            </Button>
            <Button onClick={() => store.update(idRef.current, { streaming: false }, { ms: 6500 })}>Finish</Button>
            <Button onClick={() => store.say('Quick note: saved.')}>Say</Button>
            <Button onClick={() => store.clear()}>Clear</Button>
          </div>
          <Bubbles store={store} style={INLINE_STACK} className="mt-6" />
        </div>
      );
    };
    return <Demo />;
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Start reply' }));
    expect(await c.findByRole('img', { name: 'Jody is thinking' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Add words' }));
    await userEvent.click(c.getByRole('button', { name: 'Add words' }));
    expect(await c.findByText('Sorted. Sorted.')).toBeInTheDocument();
    expect(c.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Finish' }));
    expect(await c.findByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
    streamClock.advance(6500);
    await waitFor(() => expect(c.queryByText('Sorted. Sorted.')).not.toBeInTheDocument());
  },
};

export const InPlace: Story = {
  name: 'Default placement (bottom right of the window)',
  parameters: { layout: 'fullscreen' },
  render: () => {
    const store = createBubbles();
    store.say('I am above the dock, bottom right.', { ms: Infinity });
    return <Bubbles store={store} />;
  },
};

export const AnchoredToElement: Story = {
  name: 'Anchored above an element',
  parameters: { layout: 'fullscreen' },
  render: () => {
    const Demo = () => {
      const ref = useRef<HTMLDivElement>(null);
      const store = useMemo(() => {
        const s = createBubbles();
        s.say('Right above the bar, edges aligned.', { ms: Infinity });
        return s;
      }, []);
      return (
        <div className="relative min-h-[360px]">
          <div
            ref={ref}
            className="absolute bottom-6 left-1/2 h-12 w-[420px] -translate-x-1/2 rounded-full border border-line bg-paper shadow-card"
          />
          <Bubbles store={store} anchor={ref} />
        </div>
      );
    };
    return <Demo />;
  },
};
