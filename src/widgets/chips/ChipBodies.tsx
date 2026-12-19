import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { DurationField, Range } from '../../forms';
import { IconPause, IconPlay, IconReset, IconVolumeHigh, IconVolumeLow, IconVolumeMuted } from '../../icons';
import { cx } from '../../internal/cx';
import { formatTimer } from './timerFormat';

/** A music station. */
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

/** Visible strings of the timer body. */
export interface TimerBodyLabels {
  /** Name of the clock field. */
  timer: string;
  /** Text of an add button: "5 min". */
  addMinutes: (n: number) => string;
  /** Accessible name of an add button: "Add 5 min" (it must contain the visible text). */
  addMinutesAria: (n: number) => string;
  reset: (time: string) => string;
  start: string;
  pause: string;
}

/** Visible strings of the music body. */
export interface MusicBodyLabels {
  /** Small title shown when the panel holds both blocks. */
  music: string;
  stop: string;
  mute: string;
  unmute: string;
  volume: string;
}

/** Default timer strings. */
export const TIMER_BODY_LABELS: TimerBodyLabels = {
  timer: 'Timer',
  addMinutes: (n) => `${n} min`,
  addMinutesAria: (n) => `Add ${n} min`,
  reset: (time) => `Reset the timer. Back to ${time}`,
  start: 'Start the timer',
  pause: 'Pause the timer',
};

/** Default music strings. */
export const MUSIC_BODY_LABELS: MusicBodyLabels = {
  music: 'Music',
  stop: 'Stop',
  mute: 'Mute',
  unmute: 'Unmute',
  volume: 'Volume',
};

/** The minutes the add buttons offer. */
export const ADD_MINUTE_STEPS = [1, 5, 10] as const;

export interface TimerBodyProps {
  /** Seconds left on the timer. */
  seconds: number;
  /** The length the timer returns to on reset, in seconds. Default 1500. */
  baseSeconds?: number;
  /** True while counting down. */
  running: boolean;
  /** Called by the big play and pause button. */
  onToggleRunning?: () => void;
  /** Called by the "1 min", "5 min" and "10 min" buttons with the minutes to add. */
  onAddMinutes?: (minutes: number) => void;
  /** Deprecated: use `onAddMinutes`. Called for one minute when `onAddMinutes` is absent; then only "1 min" shows. */
  onAddMinute?: () => void;
  /** Called by the reset button (shown once the timer was changed or runs). */
  onReset?: () => void;
  /** Called with a length typed into the clock, in seconds. Without it the clock is read only. */
  onSetSeconds?: (seconds: number) => void;
  /** The larger play button of the board card. */
  big?: boolean;
  /** Visible strings. */
  labels?: Partial<TimerBodyLabels>;
}

const PLAY = <IconPlay size={20} className="ml-0.5" />;

/** The timer's clock and buttons. One body for the top-bar panel and the board card. */
export function TimerBody({
  seconds,
  baseSeconds = 25 * 60,
  running,
  onToggleRunning,
  onAddMinutes,
  onAddMinute,
  onReset,
  onSetSeconds,
  big,
  labels,
}: TimerBodyProps) {
  const L = { ...TIMER_BODY_LABELS, ...labels };
  const changed = seconds !== baseSeconds || running;
  const add = onAddMinutes ?? (onAddMinute ? () => onAddMinute() : undefined);
  const steps = onAddMinutes ? ADD_MINUTE_STEPS : onAddMinute ? [1] : [];
  return (
    <div data-jk="timer-body">
      {onSetSeconds ? (
        <DurationField value={seconds} onChange={onSetSeconds} label={L.timer} />
      ) : (
        <div
          className="rounded-[14px] bg-panel2 px-3 py-5 text-center font-mono text-[46px] font-semibold tabular-nums"
          role="timer"
          aria-label={formatTimer(seconds)}
        >
          {formatTimer(seconds)}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {add &&
          steps.map((n) => (
            <button
              key={n}
              type="button"
              className="jk-mini focus-ring"
              onClick={() => add(n)}
              aria-label={L.addMinutesAria(n)}
            >
              <Plus size={14} aria-hidden="true" /> {L.addMinutes(n)}
            </button>
          ))}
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
          className={cx(
            'tap focus-ring ml-auto grid place-items-center rounded-full bg-acc text-white shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_25%,transparent)]',
            big ? 'h-12 w-12' : 'h-11 w-11',
          )}
        >
          {running ? <IconPause size={20} /> : PLAY}
        </button>
      </div>
    </div>
  );
}

export interface MusicBodyProps {
  /** Shows the small "Music" title (the panel that holds both blocks). */
  both?: boolean;
  /** The stations. Without any the body shows only the volume. */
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
  /** Where the audio or video player sits under the stations. Only the panel passes it: the card plays out of sight. */
  player?: ReactNode;
  /** Extra controls under the stations (the Spotify link field). */
  extra?: ReactNode;
  /** Visible strings. */
  labels?: Partial<MusicBodyLabels>;
}

/** The music controls: volume, stations, an optional player and extras. One body for the panel and the board card. */
export function MusicBody({
  both,
  stations = [],
  stationId,
  playing,
  onStationPick,
  onStop,
  volume = 0.6,
  onVolumeChange,
  player,
  extra,
  labels,
}: MusicBodyProps) {
  const L = { ...MUSIC_BODY_LABELS, ...labels };
  const Speaker = volume === 0 ? IconVolumeMuted : volume < 0.5 ? IconVolumeLow : IconVolumeHigh;
  const station = stations.find((s) => s.id === stationId);
  return (
    <div data-jk="music-body">
      <div className="mb-2 flex items-center gap-2">
        {both && <b className="text-[13px]">{L.music}</b>}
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
      {extra}
    </div>
  );
}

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
