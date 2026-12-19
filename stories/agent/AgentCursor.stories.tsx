import { useRef, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AgentCursor, type AgentCursorHandle } from 'jody-kit/agent';
import { Button } from 'jody-kit/primitives';

const meta = {
  title: 'Agent/AgentCursor',
  component: AgentCursor,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Jody\'s cursor (app decision D-96): an orange-to-yellow arrow, a black label with the dots mark and the status (default "Thinking…") inside a thin rainbow ring with a soft glow that turns in 7 s and stops under reduced motion. A spring (K 150, D 20.5) moves it along curved paths; it also has a speech tooltip and a click ripple. Source: jody-app jody/cursor.js and overlays/Overlays.jsx JodyCursor. Drive it through the ref handle; it positions itself inside its offset parent.',
      },
    },
  },
} satisfies Meta<typeof AgentCursor>;
export default meta;
type Story = StoryObj<typeof meta>;

function Stage({ children, height = 260 }: { children: ReactNode; height?: number }) {
  return (
    <div
      data-testid="stage"
      className="relative w-full overflow-hidden rounded-lg border border-line bg-paper-2"
      style={{ height }}
    >
      {children}
    </div>
  );
}

export const Idle: Story = {
  render: () => (
    <Stage>
      <AgentCursor initialPosition={{ x: 120, y: 90 }} />
    </Stage>
  ),
};

export const MovingOnButtonPress: Story = {
  render: function Render() {
    const ref = useRef<AgentCursorHandle>(null);
    const spots = useRef([
      { x: 520, y: 70 },
      { x: 140, y: 190 },
      { x: 420, y: 200 },
      { x: 80, y: 60 },
    ]);
    const i = useRef(0);
    return (
      <Stage height={280}>
        <div className="absolute left-4 top-4 z-10">
          <Button
            onClick={() => {
              const p = spots.current[i.current++ % spots.current.length]!;
              void ref.current?.moveTo(p);
            }}
          >
            Move Jody
          </Button>
        </div>
        <AgentCursor ref={ref} initialPosition={{ x: 80, y: 60 }} seed={7} />
      </Stage>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const stage = c.getByTestId('stage');
    const cursor = stage.querySelector('[data-jk="agent-cursor"]') as HTMLElement;
    const x0 = cursor.getBoundingClientRect().left;
    await userEvent.click(c.getByRole('button', { name: 'Move Jody' }));
    await waitFor(
      () => {
        const dx = cursor.getBoundingClientRect().left - stage.getBoundingClientRect().left - 520;
        const dy = cursor.getBoundingClientRect().top - stage.getBoundingClientRect().top - 70;
        expect(Math.hypot(dx, dy)).toBeLessThan(3);
      },
      { timeout: 4000 },
    );
    expect(cursor.getBoundingClientRect().left).not.toBe(x0);
  },
};

export const MoveTo: Story = {
  name: 'moveTo resolves near the target',
  render: function Render() {
    const ref = useRef<AgentCursorHandle>(null);
    return (
      <Stage>
        <div className="absolute left-4 top-4 z-10">
          <Button
            onClick={async () => {
              await ref.current?.moveTo({ x: 360, y: 150 });
              ref.current?.say('Done');
            }}
          >
            Go
          </Button>
        </div>
        <AgentCursor ref={ref} initialPosition={{ x: 40, y: 200 }} />
      </Stage>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Go' }));
    // the tooltip only appears after the promise resolved
    await waitFor(() => expect(canvasElement.querySelector('[data-jk-part="tooltip"]')).toHaveTextContent('Done'), {
      timeout: 4000,
    });
    const stage = c.getByTestId('stage');
    const cursor = stage.querySelector('[data-jk="agent-cursor"]') as HTMLElement;
    const r = cursor.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    expect(Math.abs(r.left - s.left - 360)).toBeLessThan(3);
    expect(Math.abs(r.top - s.top - 150)).toBeLessThan(3);
  },
};

export const ClickRipple: Story = {
  render: function Render() {
    const ref = useRef<AgentCursorHandle>(null);
    return (
      <Stage>
        <div className="absolute left-4 top-4 z-10">
          <Button onClick={() => void ref.current?.click()}>Click</Button>
        </div>
        <AgentCursor ref={ref} initialPosition={{ x: 260, y: 130 }} />
      </Stage>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Click' }));
    await waitFor(() => expect(canvasElement.querySelector('[data-jk-part="ripple"]')).not.toBeNull());
    await waitFor(() => expect(canvasElement.querySelector('[data-jk-part="ripple"]')).toBeNull(), { timeout: 2000 });
  },
};

export const WithStatus: Story = {
  render: () => (
    <Stage>
      <AgentCursor initialPosition={{ x: 100, y: 70 }} status="Adding to your board" />
      <AgentCursor name="Jody" initialPosition={{ x: 420, y: 150 }} status="" />
    </Stage>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Adding to your board')).toBeInTheDocument();
  },
};

export const Thinking: Story = {
  name: 'Thinking (default status)',
  render: () => (
    <Stage>
      <AgentCursor initialPosition={{ x: 120, y: 80 }} status="" />
    </Stage>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Thinking…');
    await expect(canvasElement.querySelector('.jk-agent-ring')).not.toBeNull();
  },
};

export const SayingText: Story = {
  render: function Render() {
    const ref = useRef<AgentCursorHandle>(null);
    return (
      <Stage>
        <div className="absolute left-4 top-4 z-10">
          <Button onClick={() => void ref.current?.say('I moved your notes next to the budget.', 3000)}>
            Say something
          </Button>
        </div>
        <AgentCursor ref={ref} initialPosition={{ x: 200, y: 150 }} />
      </Stage>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Say something' }));
    await expect(c.getByText('I moved your notes next to the budget.')).toBeInTheDocument();
  },
};

const PRESENCE = [
  { name: 'Jody', color: undefined, at: { x: 90, y: 60 }, status: 'Reading the board' },
  { name: 'Nora', color: '#e5484d', at: { x: 330, y: 120 }, status: 'Editing' },
  { name: 'Theo', color: '#3baa5c', at: { x: 190, y: 190 }, status: null },
] as const;

export const SeveralCursors: Story = {
  render: function Render() {
    const refs = useRef<Array<AgentCursorHandle | null>>([]);
    return (
      <Stage height={280}>
        <div className="absolute left-4 top-4 z-10">
          <Button
            onClick={() =>
              refs.current.forEach(
                (r, i) => void r?.moveTo({ x: 80 + ((i * 170 + 150) % 460), y: 40 + ((i * 70 + 90) % 190) }),
              )
            }
          >
            Shuffle
          </Button>
        </div>
        {PRESENCE.map((p, i) => (
          <AgentCursor
            key={p.name}
            ref={(h) => {
              refs.current[i] = h;
            }}
            name={p.name}
            color={p.color}
            icon={p.color ? <span className="size-3 rounded-full" style={{ background: p.color }} /> : undefined}
            initialPosition={p.at}
            status={p.status}
            seed={i + 1}
          />
        ))}
      </Stage>
    );
  },
};

export const Hidden: Story = {
  render: function Render() {
    const ref = useRef<AgentCursorHandle>(null);
    return (
      <Stage>
        <div className="absolute left-4 top-4 z-10 flex gap-2">
          <Button onClick={() => ref.current?.show()}>Show</Button>
          <Button onClick={() => ref.current?.hide()}>Hide</Button>
        </div>
        <AgentCursor ref={ref} hidden initialPosition={{ x: 200, y: 140 }} />
      </Stage>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const cursor = canvasElement.querySelector('[data-jk="agent-cursor"]') as HTMLElement;
    expect(cursor).not.toHaveAttribute('data-visible');
    await userEvent.click(c.getByRole('button', { name: 'Show' }));
    await waitFor(() => expect(cursor).toHaveAttribute('data-visible'));
  },
};
