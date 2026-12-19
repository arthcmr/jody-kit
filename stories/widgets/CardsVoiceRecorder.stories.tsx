import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { VoiceRecorder, type VoiceRecorderEngine } from 'jody-kit/widgets';
import { Cell, Sheet } from './_cardsShared';

/** A recorder double: a moving level, a one-second silent WAV as the result. */
function fakeEngine(): VoiceRecorderEngine {
  let iv: ReturnType<typeof setInterval> | undefined;
  const listeners = new Set<(n: number) => void>();
  return {
    start: async () => {
      iv = setInterval(() => listeners.forEach((l) => l(0.2 + Math.random() * 0.7)), 80);
    },
    stop: async () => {
      clearInterval(iv);
      const head = new Uint8Array(44 + 8000);
      const v = new DataView(head.buffer);
      const tag = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      tag(0, 'RIFF');
      v.setUint32(4, 36 + 8000, true);
      tag(8, 'WAVE');
      tag(12, 'fmt ');
      v.setUint32(16, 16, true);
      v.setUint16(20, 1, true);
      v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true);
      v.setUint32(28, 8000, true);
      v.setUint16(32, 1, true);
      v.setUint16(34, 8, true);
      tag(36, 'data');
      v.setUint32(40, 8000, true);
      head.fill(128, 44);
      return { blob: new Blob([head], { type: 'audio/wav' }), seconds: 1, mimeType: 'audio/wav' };
    },
    pause: () => clearInterval(iv),
    resume: () => {},
    onLevel: (l) => (listeners.add(l), () => void listeners.delete(l)),
    onData: () => () => {},
  };
}
const blocked = (): VoiceRecorderEngine => ({
  ...fakeEngine(),
  start: async () => {
    throw new Error('denied');
  },
});

const meta = {
  title: 'Widgets/Cards/VoiceRecorder',
  component: VoiceRecorder,
  args: { inline: true, onCancel: fn(), onDone: fn(), transcript: '' },
  decorators: [
    (S) => (
      <div style={{ width: 380 }}>
        <S />
      </div>
    ),
  ],
  parameters: { layout: 'padded' },
} satisfies Meta<typeof VoiceRecorder>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = { args: { recorder: fakeEngine() } };
export const Recording: Story = {
  args: {
    recorder: fakeEngine(),
    defaultState: 'recording',
    defaultSeconds: 14,
    transcript: 'Remind me to send the revised budget to finance',
  },
};
export const Paused: Story = { args: { recorder: fakeEngine(), defaultState: 'paused', defaultSeconds: 14 } };
export const Done: Story = {
  args: {
    recorder: fakeEngine(),
    defaultState: 'done',
    defaultSeconds: 21,
    transcript: 'Remind me to send the revised budget to finance.',
  },
};
export const Blocked: Story = { args: { recorder: blocked(), defaultState: 'blocked' } };

function Grid() {
  const cells: [string, Story['args']][] = [
    ['Idle', {}],
    [
      'Recording',
      { defaultState: 'recording', defaultSeconds: 14, transcript: 'Remind me to send the revised budget' },
    ],
    ['Paused', { defaultState: 'paused', defaultSeconds: 14 }],
    ['Done', { defaultState: 'done', defaultSeconds: 21 }],
    ['Blocked', { defaultState: 'blocked' }],
  ];
  return (
    <Sheet>
      {[300, 400].flatMap((w) =>
        cells.map(([l, a]) => (
          <Cell key={`${l}${w}`} label={`${l}, ${w}px`} width={w}>
            <VoiceRecorder inline recorder={fakeEngine()} {...a} />
          </Cell>
        )),
      )}
    </Sheet>
  );
}
export const States: Story = { render: () => <Grid />, decorators: [], parameters: { layout: 'fullscreen' } };
export const StatesDark: Story = {
  render: () => <Grid />,
  decorators: [],
  parameters: { layout: 'fullscreen' },
  globals: { theme: 'dark' },
};

export const RecordFlow: Story = {
  args: { recorder: fakeEngine() },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /Start recording/ }));
    await expect(await c.findByText('Listening…')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Pause' }));
    await expect(c.getByText('Paused')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Resume' }));
    await userEvent.click(c.getByRole('button', { name: 'Stop' }));
    await expect(await c.findByText('Recorded')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Done' }));
    await expect(args.onDone).toHaveBeenCalled();
  },
};
