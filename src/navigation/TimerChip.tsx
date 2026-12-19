import { forwardRef, useState, type ReactNode } from 'react';
import { IconNote, IconPause, IconPlay, IconVolumeHigh, IconVolumeLow, IconVolumeMuted } from '../icons';
import { cx } from '../internal/cx';
import { Range } from '../forms';
import { Popover } from '../overlays';
import { formatTimer } from './timerFormat';

/** Visible strings of the timer chip. */
export interface TimerChipLabels {
  start: string;
  pause: string;
  open: (time: string, running: boolean) => string;
}

const DEFAULT_LABELS: TimerChipLabels = {
  start: 'Start the timer',
  pause: 'Pause the timer',
  open: (time, running) => `Timer: ${time}${running ? ', running' : ''}. Open the timer`,
};

const CHIP = 'bg-acc-soft text-acc-ink';
const RING = 'ring-2 ring-acc';

export interface TimerChipProps {
  /** Seconds left. */
  seconds: number;
  /** True while counting down. */
  running: boolean;
  /** Called by the round play and pause button. */
  onToggle: () => void;
  /** Called by the time button (opens the timer panel). */
  onOpen: () => void;
  /** True while the panel is open: draws the accent ring. */
  open?: boolean;
  /** What you are focusing on, shown as the tooltip. */
  focusing?: string;
  /** Visible strings. */
  labels?: Partial<TimerChipLabels>;
  /** Classes for the chip. */
  className?: string;
}

/** The timer chip at the top right: a round play and pause button and the time. The time opens the panel. */
export const TimerChip = forwardRef<HTMLDivElement, TimerChipProps>(function TimerChip(
  { seconds, running, onToggle, onOpen, open, focusing, labels, className },
  ref,
) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const time = formatTimer(seconds);
  return (
    <div
      ref={ref}
      data-jk="timer-chip"
      data-timerchip=""
      className={cx('flex h-10 items-center gap-1 rounded-[12px] px-1 transition', CHIP, open && RING, className)}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-label={running ? L.pause : L.start}
        title={running ? 'Pause' : 'Start'}
        className="tap focus-ring grid h-8 w-8 place-items-center rounded-full bg-acc text-white hover:brightness-110"
      >
        {running ? <IconPause size={14} /> : <IconPlay size={14} className="ml-px" />}
      </button>
      <button
        type="button"
        onClick={onOpen}
        aria-label={L.open(time, running)}
        aria-expanded={!!open}
        title={focusing ? `Focusing on ${focusing}` : 'Timer'}
        className="tap focus-ring h-8 rounded-[9px] px-1.5"
      >
        <span
          className={cx(
            'font-mono text-[17px] font-semibold tabular-nums tracking-[0.06em]',
            running ? 'text-acc-ink' : 'text-ink-2',
          )}
        >
          {time}
        </span>
      </button>
    </div>
  );
});

export interface MusicChipProps {
  /** Name of the station that is on, or none. */
  station?: string | null;
  /** True while it plays. */
  playing?: boolean;
  /** Called by the play and pause button. */
  onToggle?: () => void;
  /** Called by the name, or by the button when no station is on (opens the music panel). */
  onOpen: () => void;
  /** True while the panel is open: draws the accent ring. */
  open?: boolean;
  /** Volume from 0 to 1. With `onVolumeChange` the speaker button opens a slider. */
  volume?: number;
  /** Called with the new volume. */
  onVolumeChange?: (volume: number) => void;
  /** Icon shown before the station name when it is not playing (a Spotify mark). */
  mark?: ReactNode;
  /** Visible strings. */
  labels?: { music?: string; volume?: string };
  /** Classes for the chip. */
  className?: string;
}

/** The music chip, left of the timer chip: a note button, or with a station on, play and pause, its name and volume. */
export function MusicChip({
  station,
  playing,
  onToggle,
  onOpen,
  open,
  volume = 0.6,
  onVolumeChange,
  mark,
  labels,
  className,
}: MusicChipProps) {
  const L = { music: 'Music', volume: 'Volume', ...labels };
  const [vol, setVol] = useState(false);
  if (!station) {
    return (
      <button
        type="button"
        data-jk="music-chip"
        data-timerchip=""
        onClick={onOpen}
        aria-label={L.music}
        aria-expanded={!!open}
        title={L.music}
        className={cx(
          'tap focus-ring grid h-10 w-10 place-items-center rounded-[12px] transition',
          CHIP,
          open && RING,
          className,
        )}
      >
        <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-full bg-inkp text-panel">
          <IconNote size={14} strokeWidth={2.2} />
        </span>
      </button>
    );
  }
  const Speaker = volume === 0 ? IconVolumeMuted : volume < 0.5 ? IconVolumeLow : IconVolumeHigh;
  return (
    <div
      data-jk="music-chip"
      data-timerchip=""
      className={cx(
        'relative flex h-10 items-center gap-1 rounded-[12px] px-1 transition',
        CHIP,
        open && RING,
        className,
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-label={`${playing ? 'Pause' : 'Play'} ${station}`}
        className="tap focus-ring grid h-8 w-8 place-items-center rounded-full bg-inkp text-panel"
      >
        {playing ? <IconPause size={13} /> : <IconPlay size={13} className="ml-px" />}
      </button>
      <button
        type="button"
        onClick={onOpen}
        aria-expanded={!!open}
        title="Stations and player"
        className="tap focus-ring flex h-8 max-w-[150px] items-center gap-1.5 rounded-[9px] px-1.5 text-[13px] font-semibold"
      >
        {playing ? (
          <span aria-hidden="true" className="flex h-3 flex-none items-end gap-[2px]">
            {[0, 0.2, 0.4].map((d) => (
              <i
                key={d}
                className="block w-[3px] animate-[jk-eq_0.9s_ease-in-out_infinite] rounded-[1px] bg-current"
                style={{ animationDelay: `${d}s` }}
              />
            ))}
          </span>
        ) : (
          mark
        )}
        <span className="truncate">{station}</span>
      </button>
      {onVolumeChange && (
        <Popover
          open={vol}
          onOpenChange={setVol}
          placement="bottom-end"
          title={L.volume}
          aria-label={L.volume}
          variant="plain"
          className="flex w-[190px] items-center gap-2 rounded-[12px] px-3 py-2.5"
          trigger={(p) => (
            <button
              {...p}
              type="button"
              aria-label={L.volume}
              title={`${L.volume} ${Math.round(volume * 100)}%`}
              className="tap focus-ring grid h-8 w-8 place-items-center rounded-[9px] hover:bg-acc/15"
            >
              <Speaker size={17} />
            </button>
          )}
        >
          <Range
            label={L.volume}
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={onVolumeChange}
            className="flex-1"
          />
          <span className="w-8 text-right text-[12px] tabular-nums text-mute">{Math.round(volume * 100)}</span>
        </Popover>
      )}
    </div>
  );
}
