import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TimerPanel, type TimerStation } from './TimerPanel';
import { formatTimer } from './timerFormat';

const stations: TimerStation[] = [
  { id: 'rain', name: 'Rain on a roof', note: 'Soft and steady' },
  { id: 'lofi', name: 'Lofi radio', note: 'Opens in a new tab', external: true },
];
const base = { seconds: 1500, running: false, onToggleRunning: () => {} };

describe('formatTimer', () => {
  it('pads, rounds and clamps', () => {
    expect(formatTimer(1500)).toBe('25:00');
    expect(formatTimer(61.4)).toBe('01:01');
    expect(formatTimer(-5)).toBe('00:00');
    expect(formatTimer(Number.NaN)).toBe('00:00');
    expect(formatTimer(6000)).toBe('100:00');
  });
});

describe('TimerPanel', () => {
  it('titles itself by part', () => {
    const { rerender } = render(<TimerPanel {...base} />);
    expect(screen.getByRole('region', { name: 'Timer and music' })).toBeInTheDocument();
    rerender(<TimerPanel {...base} part="timer" />);
    expect(screen.getByRole('region', { name: 'Timer' })).toBeInTheDocument();
    expect(screen.queryByText('Volume')).toBeNull();
    rerender(<TimerPanel {...base} part="music" stations={stations} />);
    expect(screen.getByRole('region', { name: 'Music' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start the timer' })).toBeNull();
  });

  it('starts and pauses, adds a minute, resets only once changed', async () => {
    const user = userEvent.setup();
    const toggle = vi.fn();
    const add = vi.fn();
    const reset = vi.fn();
    const { rerender } = render(
      <TimerPanel {...base} part="timer" onToggleRunning={toggle} onAddMinutes={add} onReset={reset} />,
    );
    expect(screen.queryByRole('button', { name: /Reset the timer/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Start the timer' }));
    await user.click(screen.getByRole('button', { name: 'Add 1 minute' }));
    expect(toggle).toHaveBeenCalled();
    expect(add).toHaveBeenCalledWith(1);
    rerender(
      <TimerPanel
        {...base}
        seconds={1560}
        running
        part="timer"
        onToggleRunning={toggle}
        onAddMinutes={add}
        onReset={reset}
      />,
    );
    expect(screen.getByRole('button', { name: 'Pause the timer' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset the timer. Back to 25:00' }));
    expect(reset).toHaveBeenCalled();
  });

  it('sets the length by typing into the clock', async () => {
    const user = userEvent.setup();
    const set = vi.fn();
    render(<TimerPanel {...base} part="timer" onSetSeconds={set} />);
    await user.click(screen.getByRole('button', { name: /Click to type how long/ }));
    await user.keyboard('{Control>}a{/Control}45:30{Enter}');
    expect(set).toHaveBeenCalledWith(2730);
  });

  it('shows a read-only clock without onSetSeconds', () => {
    render(<TimerPanel {...base} part="timer" />);
    expect(screen.getByRole('timer')).toHaveAccessibleName('25:00');
  });

  it('focus goal: hint when empty, goal with switches when set', async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    const stuck = vi.fn();
    const hide = vi.fn();
    const { rerender } = render(<TimerPanel {...base} part="timer" showGoal goal="" />);
    expect(screen.getByText('Click a card to focus on it.')).toBeInTheDocument();
    rerender(
      <TimerPanel
        {...base}
        part="timer"
        showGoal
        goal="Write the brief"
        onStuck={stuck}
        onDoneGoal={done}
        onHideRestChange={hide}
      />,
    );
    expect(screen.getByText('Write the brief')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Hide the rest' }));
    expect(hide).toHaveBeenCalledWith(true);
    await user.click(screen.getByRole('button', { name: "I'm stuck" }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(stuck).toHaveBeenCalled();
    expect(done).toHaveBeenCalled();
  });

  it('music: picks a station, shows stop only when one is on, mutes and sets volume', async () => {
    const user = userEvent.setup();
    const pick = vi.fn();
    const stop = vi.fn();
    const vol = vi.fn();
    const { rerender } = render(
      <TimerPanel
        {...base}
        part="music"
        stations={stations}
        onStationPick={pick}
        onStop={stop}
        volume={0.6}
        onVolumeChange={vol}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Rain on a roof/ }));
    expect(pick).toHaveBeenCalledWith('rain');
    await user.click(screen.getByRole('button', { name: 'Mute' }));
    expect(vol).toHaveBeenCalledWith(0);
    rerender(
      <TimerPanel
        {...base}
        part="music"
        stations={stations}
        stationId="rain"
        playing
        onStationPick={pick}
        onStop={stop}
        volume={0}
        onVolumeChange={vol}
        player={<div>player</div>}
      />,
    );
    expect(screen.getByRole('button', { name: /Rain on a roof/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Stop' }));
    expect(stop).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Unmute' })).toBeInTheDocument();
    expect(screen.getByText('player')).toBeInTheDocument();
  });

  it('closes', async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    render(<TimerPanel {...base} part="timer" onClose={close} />);
    await user.click(screen.getByRole('button', { name: 'Close timer' }));
    expect(close).toHaveBeenCalled();
  });

  it('adds 1, 5 and 10 minutes', async () => {
    const user = userEvent.setup();
    const add = vi.fn();
    render(<TimerPanel {...base} part="timer" onAddMinutes={add} />);
    await user.click(screen.getByRole('button', { name: 'Add 1 minute' }));
    await user.click(screen.getByRole('button', { name: 'Add 5 minutes' }));
    await user.click(screen.getByRole('button', { name: 'Add 10 minutes' }));
    expect(add.mock.calls).toEqual([[1], [5], [10]]);
    expect(screen.getByRole('button', { name: 'Add 10 minutes' })).toHaveTextContent('10 min');
  });

  it('keeps onAddMinute as an alias for one minute', async () => {
    const user = userEvent.setup();
    const add = vi.fn();
    render(<TimerPanel {...base} part="timer" onAddMinute={add} />);
    expect(screen.queryByRole('button', { name: 'Add 5 minutes' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Add 1 minute' }));
    expect(add).toHaveBeenCalledTimes(1);
  });

  it('shows "On the board" only with the prop, in the timer and music parts', async () => {
    const user = userEvent.setup();
    const put = vi.fn();
    const { rerender } = render(<TimerPanel {...base} part="timer" />);
    expect(screen.queryByRole('button', { name: /On the board/ })).toBeNull();
    rerender(<TimerPanel {...base} part="timer" onPutOnBoard={put} onClose={() => {}} />);
    const btn = screen.getByRole('button', { name: /On the board/ });
    expect(btn).toHaveAttribute('title', 'Put it on the board as a card (or drag the chip there)');
    await user.click(btn);
    expect(put).toHaveBeenCalledWith('timer');
    rerender(<TimerPanel {...base} part="music" onPutOnBoard={put} />);
    await user.click(screen.getByRole('button', { name: /On the board/ }));
    expect(put).toHaveBeenLastCalledWith('music');
    rerender(<TimerPanel {...base} part="both" onPutOnBoard={put} />);
    expect(screen.queryByRole('button', { name: /On the board/ })).toBeNull();
  });
});
