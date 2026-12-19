import { forwardRef, useId, type HTMLAttributes, type ReactNode } from 'react';
import { IconX } from '../icons';
import { cx } from '../internal/cx';
import {
  IconPinOut,
  MusicBody,
  MUSIC_BODY_LABELS,
  TimerBody,
  TIMER_BODY_LABELS,
  type TimerStation,
} from '../widgets/chips';

export type { TimerStation };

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
  /** Text of an add button: "5 min". */
  addMinutes: (n: number) => string;
  /** Accessible name of an add button: "Add 5 minutes". */
  addMinutesAria: (n: number) => string;
  /** Text of the "On the board" button. */
  onBoard: string;
  /** Tooltip of the "On the board" button. */
  onBoardTitle: string;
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
  addMinutes: TIMER_BODY_LABELS.addMinutes,
  addMinutesAria: TIMER_BODY_LABELS.addMinutesAria,
  onBoard: 'On the board',
  onBoardTitle: 'Put it on the board as a card (or drag the chip there)',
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
  /** Called by the "1 min", "5 min" and "10 min" buttons with the minutes to add. */
  onAddMinutes?: (minutes: number) => void;
  /** Deprecated: use `onAddMinutes`. Called for one minute when `onAddMinutes` is absent; then only "1 min" shows. */
  onAddMinute?: () => void;
  /** Called by "On the board" in the header of the timer or music part: put it on the board as a card. Absent hides it. */
  onPutOnBoard?: (kind: 'timer' | 'music') => void;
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
    onAddMinutes,
    onAddMinute,
    onPutOnBoard,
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
        {onPutOnBoard && part !== 'both' && (
          <button
            type="button"
            onClick={() => onPutOnBoard(part)}
            title={L.onBoardTitle}
            className="tap focus-ring ml-auto flex h-8 items-center gap-1.5 rounded-[8px] px-2 text-[12.5px] font-medium text-mute hover:bg-panel2 hover:text-ink"
          >
            <IconPinOut size={15} aria-hidden="true" /> {L.onBoard}
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={L.close(title)}
            className={cx(
              'tap focus-ring grid h-8 w-8 place-items-center rounded-[8px] hover:bg-panel2',
              !(onPutOnBoard && part !== 'both') && 'ml-auto',
            )}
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
            <TimerBody
              seconds={seconds}
              baseSeconds={baseSeconds}
              running={running}
              onToggleRunning={onToggleRunning}
              onAddMinutes={onAddMinutes}
              onAddMinute={onAddMinute}
              onReset={onReset}
              onSetSeconds={onSetSeconds}
              labels={{ ...TIMER_BODY_LABELS, timer: L.titleTimer, ...L }}
            />
          </div>
        )}
        {showMusic && (
          <div data-jk-part="music" className="px-5 py-4">
            <MusicBody
              both={part === 'both'}
              stations={stations}
              stationId={stationId}
              playing={playing}
              onStationPick={onStationPick}
              onStop={onStop}
              volume={volume}
              onVolumeChange={onVolumeChange}
              player={player}
              extra={musicExtra}
              labels={{ ...MUSIC_BODY_LABELS, ...L }}
            />
          </div>
        )}
      </div>
    </section>
  );
});
