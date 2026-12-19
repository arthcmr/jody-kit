import { forwardRef, useId, type HTMLAttributes, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { DurationField, Range } from '../forms';
import { IconPause, IconPlay, IconReset, IconVolumeHigh, IconVolumeLow, IconVolumeMuted, IconX } from '../icons';
import { cx } from '../internal/cx';
import { formatTimer } from './timerFormat';

/** A music station in the panel. */
export interface TimerStation {
  /** Stable id. */
  id: string;
  /** Name. */
  name: string;
  /** One line under the name. */
  note?: string;
  /** Icon in the round badge (a brand mark). Without it the play or equalizer glyph shows. */
  icon?: ReactNode;
  /** Opens elsewhere: shows the arrow at the right. */
  external?: boolean;
}

/** Which blocks the panel shows: the timer chip opens `timer`, the music chip `music`. */
export type TimerPanelPart = 'timer' | 'music' | 'both';

/** Visible strings of the timer panel. */
export interface TimerPanelLabels {
  titleTimer: string;
  titleMusic: string;
  titleBoth: string;
  close: (title: string) => string;
  focusingOn: string;
  focusEmpty: string;
  hideRest: string;
  stuck: string;
  done: string;
  addMinute: string;
  reset: (time: string) => string;
  start: string;
  pause: string;
  music: string;
  stop: string;
  mute: string;
  unmute: string;
  volume: string;
}

const DEFAULT_LABELS: TimerPanelLabels = {
  titleTimer: 'Timer',
  titleMusic: 'Music',
  titleBoth: 'Timer and music',
  close: (t) => `Close ${t.toLowerCase()}`,
  focusingOn: 'Focusing on',
  focusEmpty: 'Click a card to focus on it.',
  hideRest: 'Hide the rest',
  stuck: "I'm stuck",
  done: 'Done',
  addMinute: '1 min',
  reset: (time) => `Reset the timer. Back to ${time}`,
  start: 'Start the timer',
  pause: 'Pause the timer',
  music: 'Music',
  stop: 'Stop',
  mute: 'Mute',
  unmute: 'Unmute',
  volume: 'Volume',
};

export interface TimerPanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children' | 'onVolumeChange'> {
  /** What to show: the timer, the music, or both. Default `both`. */
  part?: TimerPanelPart;
  /** Called by the close button. */
  onClose?: () => void;
  /** Seconds left on the timer. */
  seconds: number;
  /** The length the timer returns to on reset, in seconds. Default 1500. */
  baseSeconds?: number;
  /** True while counting down. */
  running: boolean;
  /** Called by the big play and pause button. */
  onToggleRunning: () => void;
  /** Called by the "+ 1 min" button. */
  onAddMinute?: () => void;
  /** Called by the reset button (shown once the timer was changed or runs). */
  onReset?: () => void;
  /** Called with a length typed into the clock, in seconds. Without it the clock is read only. */
  onSetSeconds?: (seconds: number) => void;
  /** Show the focus goal block (Focus mode only). */
  showGoal?: boolean;
  /** What you are focusing on. Empty shows the hint. */
  goal?: string | null;
  /** The "hide the rest" switch. */
  hideRest?: boolean;
  /** Called when the switch changes. */
  onHideRestChange?: (value: boolean) => void;
  /** Called by "I'm stuck". */
  onStuck?: () => void;
  /** Called by "Done": clears the goal. */
  onDoneGoal?: () => void;
  /** The stations. Without any the music block shows only the volume. */
  stations?: TimerStation[];
  /** Id of the station that is on. */
  stationId?: string | null;
  /** True while it plays. */
  playing?: boolean;
  /** Called with a station id: start it, or pause it when it is the one on. */
  onStationPick?: (id: string) => void;
  /** Called by the Stop button. */
  onStop?: () => void;
  /** Volume from 0 to 1. */
  volume?: number;
  /** Called with the new volume. */
  onVolumeChange?: (volume: number) => void;
  /** Where the audio or video player sits under the stations (the app mounts its iframe host here). */
  player?: ReactNode;
  /** Extra controls under the stations (the Spotify link field). */
  musicExtra?: ReactNode;
  /** Visible strings. */
  labels?: Partial<TimerPanelLabels>;
}

const PLAY = <IconPlay size={20} className="ml-0.5" />;

/**
 * Timer and music panel, opened from the chips at the top right: the focus goal, a big seven-segment clock you can type
 * into, +1 min and reset, and music (volume, stations, a slot for the player). It holds no state and plays nothing.
 */
export const TimerPanel = forwardRef<HTMLElement, TimerPanelProps>(function TimerPanel(
  {
    part = 'both',
    onClose,
    seconds,
    baseSeconds = 25 * 60,
    running,
    onToggleRunning,
    onAddMinute,
    onReset,
    onSetSeconds,
    showGoal,
    goal,
    hideRest,
    onHideRestChange,
    onStuck,
    onDoneGoal,
    stations = [],
    stationId,
    playing,
    onStationPick,
    onStop,
    volume = 0.6,
    onVolumeChange,
    player,
    musicExtra,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const id = useId();
  const showTimer = part !== 'music';
  const showMusic = part !== 'timer';
  const title = part === 'timer' ? L.titleTimer : part === 'music' ? L.titleMusic : L.titleBoth;
  const Speaker = volume === 0 ? IconVolumeMuted : volume < 0.5 ? IconVolumeLow : IconVolumeHigh;
  const changed = seconds !== baseSeconds || running;
  const station = stations.find((s) => s.id === stationId);
  return (
    <section
      ref={ref}
      aria-labelledby={`${id}-title`}
      data-jk="timer-panel"
      data-part={part}
      className={cx(
        'jk-panel flex max-h-[calc(100vh-80px)] w-[340px] max-w-full flex-col overflow-hidden rounded-[18px] text-ink',
        className,
      )}
      {...rest}
    >
      <header className="flex h-[56px] shrink-0 items-center border-b border-pline pl-5 pr-3">
        <b id={`${id}-title`} className="text-[15px]">
          {title}
        </b>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={L.close(title)}
            className="tap focus-ring ml-auto grid h-8 w-8 place-items-center rounded-[8px] hover:bg-panel2"
          >
            <IconX size={17} />
          </button>
        )}
      </header>
      <div data-scroll="" className="min-h-0 flex-1 overflow-y-auto">
        {showTimer && showGoal && (
          <div data-jk-part="goal" className="border-b border-pline px-5 py-4">
            <div className="mb-1 text-[12px] font-semibold text-mute">{L.focusingOn}</div>
            {goal ? (
              <>
                <b className="block truncate text-[15px]" title={goal}>
                  {goal}
                </b>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {onHideRestChange && (
                    <label className="flex items-center gap-1.5 text-[13px] text-ink-2">
                      <input
                        type="checkbox"
                        checked={!!hideRest}
                        onChange={(e) => onHideRestChange(e.target.checked)}
                        className="accent-acc"
                      />
                      {L.hideRest}
                    </label>
                  )}
                  {onStuck && (
                    <button type="button" className="jk-mini focus-ring ml-auto" onClick={onStuck}>
                      {L.stuck}
                    </button>
                  )}
                  {onDoneGoal && (
                    <button type="button" className="jk-mini focus-ring" onClick={onDoneGoal}>
                      {L.done}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="m-0 text-[13px] text-mute">{L.focusEmpty}</p>
            )}
          </div>
        )}
        {showTimer && (
          <div data-jk-part="timer" className={cx('px-5 py-4', showMusic && 'border-b border-pline')}>
            {onSetSeconds ? (
              <DurationField value={seconds} onChange={onSetSeconds} label={L.titleTimer} />
            ) : (
              <div
                className="rounded-[14px] bg-panel2 px-3 py-5 text-center font-mono text-[46px] font-semibold tabular-nums"
                role="timer"
                aria-label={formatTimer(seconds)}
              >
                {formatTimer(seconds)}
              </div>
            )}
            <div className="mt-3 flex items-center gap-2">
              {onAddMinute && (
                <button type="button" className="jk-mini focus-ring" onClick={onAddMinute}>
                  <Plus size={14} aria-hidden="true" /> {L.addMinute}
                </button>
              )}
              {changed && onReset && (
                <button
                  type="button"
                  className="jk-mini focus-ring !w-8 !px-0"
                  onClick={onReset}
                  aria-label={L.reset(formatTimer(baseSeconds))}
                  title={L.reset(formatTimer(baseSeconds))}
                >
                  <IconReset size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={onToggleRunning}
                aria-label={running ? L.pause : L.start}
                className="tap focus-ring ml-auto grid h-11 w-11 place-items-center rounded-full bg-acc text-white shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_25%,transparent)]"
              >
                {running ? <IconPause size={20} /> : PLAY}
              </button>
            </div>
          </div>
        )}
        {showMusic && (
          <div data-jk-part="music" className="px-5 py-4">
            <div className="mb-2 flex items-center gap-2">
              {part === 'both' && <b className="text-[13px]">{L.music}</b>}
              {station && onStop && (
                <button type="button" className="jk-mini focus-ring ml-auto" onClick={onStop}>
                  {L.stop}
                </button>
              )}
            </div>
            {onVolumeChange && (
              <div className="mb-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onVolumeChange(volume ? 0 : 0.6)}
                  className="tap focus-ring grid h-7 w-7 place-items-center text-ink-2"
                  aria-label={volume ? L.mute : L.unmute}
                >
                  <Speaker size={18} />
                </button>
                <Range
                  label={L.volume}
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  onChange={onVolumeChange}
                  className="flex-1"
                />
              </div>
            )}
            {stations.length > 0 && (
              <div className="grid grid-cols-1 gap-1.5">
                {stations.map((s) => {
                  const on = s.id === stationId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onStationPick?.(s.id)}
                      aria-pressed={on}
                      className={cx(
                        'focus-ring flex items-center gap-3 rounded-[12px] border px-3 py-2 text-left',
                        on ? 'border-acc bg-acc-soft' : 'border-pline hover:bg-panel2',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cx(
                          'grid h-8 w-8 flex-none place-items-center rounded-full',
                          on ? 'bg-acc text-white' : 'bg-panel2 text-ink-2',
                        )}
                      >
                        {s.icon ?? (on && playing ? <Eq /> : <IconPlay size={16} />)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="block text-[13.5px]">{s.name}</b>
                        {s.note && <span className="block truncate text-[12px] text-mute">{s.note}</span>}
                      </span>
                      {s.external && (
                        <span aria-hidden="true" className="text-[12px] text-mute">
                          ↗
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            {player && <div className="mt-3">{player}</div>}
            {musicExtra}
          </div>
        )}
      </div>
    </section>
  );
});

function Eq() {
  return (
    <span aria-hidden="true" className="flex h-3.5 items-end gap-[2px]">
      {[0, 0.2, 0.4].map((d) => (
        <i
          key={d}
          className="block w-[3px] animate-[jk-eq_0.9s_ease-in-out_infinite] rounded-[1px] bg-white"
          style={{ animationDelay: `${d}s` }}
        />
      ))}
    </span>
  );
}
