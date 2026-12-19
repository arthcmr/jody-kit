import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import {
  ChipsHostProvider,
  MusicCard,
  SAMPLE_STATIONS,
  TimerCard,
  type MusicBodyProps,
  type TimerBodyProps,
  type TimerStation,
} from 'jody-kit/widgets';
import { Cell, Sheet } from './_cardsShared';

const meta = { title: 'Widgets/Cards/Timer and music', parameters: { layout: 'padded' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const STATIONS: TimerStation[] = SAMPLE_STATIONS.map((name, i) => ({ id: `s${i}`, name, note: 'Invented station' }));
const item = (type: string, w: number, h: number) => ({ id: `${type}1`, type, x: 0, y: 0, w, h, data: {} });

function Cards({
  running,
  station,
  playing,
  selected,
}: {
  running: boolean;
  station: string | null;
  playing: boolean;
  selected?: boolean;
}) {
  const [t, setT] = useState(running ? 1234 : 1500);
  const [vol, setVol] = useState(0.5);
  const [st, setSt] = useState(station);
  const timer: TimerBodyProps = {
    seconds: t,
    running,
    onToggleRunning: fn(),
    onAddMinutes: (n) => setT(t + n * 60),
    onReset: () => setT(1500),
    onSetSeconds: setT,
  };
  const music: MusicBodyProps = {
    stations: STATIONS,
    stationId: st,
    playing: playing && !!st,
    onStationPick: setSt,
    onStop: () => setSt(null),
    volume: vol,
    onVolumeChange: setVol,
  };
  return (
    <ChipsHostProvider value={{ timer, music, onBack: fn() }}>
      <Sheet>
        <Cell label="Timer 340 x 256" width={340} height={256}>
          <TimerCard item={item('timer', 340, 256)} selected={selected} />
        </Cell>
        <Cell label="Music 360 x 430" width={360} height={430}>
          <MusicCard item={item('music', 360, 430)} selected={selected} />
        </Cell>
      </Sheet>
    </ChipsHostProvider>
  );
}

/** Nothing running, no station picked. */
export const Idle: Story = {
  render: () => <Cards running={false} station={null} playing={false} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('Click the clock to set how long')).toBeInTheDocument();
    await expect(c.getByText('Pick a station')).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Add 5 minutes' }));
    await userEvent.click(c.getByRole('button', { name: /Rain on a roof/ }));
    await expect(c.getByText('Paused · Rain on a roof')).toBeInTheDocument();
  },
};

/** The timer counts down and a station plays. */
export const RunningAndPlaying: Story = {
  render: () => <Cards running station="s1" playing />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('Running · 20:34 left')).toBeInTheDocument();
    await expect(c.getByText('Playing · Late night keys')).toBeInTheDocument();
  },
};

/** The same two cards in the dark theme. */
export const Dark: Story = {
  render: () => <Cards running station="s0" playing />,
  globals: { theme: 'dark' },
};

/** Selected: the body scrolls. */
export const Selected: Story = { render: () => <Cards running={false} station="s2" playing={false} selected /> };
