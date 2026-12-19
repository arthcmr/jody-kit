import { forwardRef, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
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
  /** Ghost label while the chip is dragged. */
  dragGhost: (name: string) => string;
  /** Name in the ghost label. */
  name: string;
  /** Tooltip that says the chip can be dragged to the board. */
  dragHint: string;
}

const DEFAULT_LABELS: TimerChipLabels = {
  start: 'Start the timer',
  pause: 'Pause the timer',
  open: (time, running) => `Timer: ${time}${running ? ', running' : ''}. Open the timer`,
  dragGhost: (name) => `${name} · drop on the board`,
  name: 'Timer',
  dragHint: 'Drag onto the board to make it a card',
};

/** Which chip. */
export type ChipKind = 'timer' | 'music';

/** Where a chip was let go, in viewport pixels. */
export interface ChipDragPoint {
  x: number;
  y: number;
}

/** A chip moves this far (|dx| + |dy|, px) before it counts as a drag and not a click. */
export const CHIP_DRAG_THRESHOLD = 6;

/** Height (px, from the top of the viewport) of the spot where a chip card goes back to the top bar. jody-app's value (D-122). */
export const CHIP_DOCK_SPOT_H = 84;
/** Width (px, from the right edge of the viewport) of the same spot. jody-app's value (D-122). */
export const CHIP_DOCK_SPOT_W = 520;

/**
 * Whether a point is over the top-right spot where a chip card goes back to the top bar (jody-app D-122): the top
 * {@link CHIP_DOCK_SPOT_H} px, the right {@link CHIP_DOCK_SPOT_W} px of the viewport.
 */
export function inChipDockSpot(x: number, y: number, viewportWidth: number): boolean {
  return y < CHIP_DOCK_SPOT_H && x > viewportWidth - CHIP_DOCK_SPOT_W;
}

/**
 * Pointer handling for a draggable chip: a drag past {@link CHIP_DRAG_THRESHOLD} shows a ghost label that follows the
 * pointer and, on release outside the dock spot, calls `onDragOut(kind, point)`. The click after a drag is swallowed.
 */
function useChipDrag(
  kind: ChipKind,
  name: string,
  ghostLabel: (name: string) => string,
  onDragOut?: (kind: ChipKind, point: ChipDragPoint) => void,
) {
  const live = useRef({ name, ghostLabel, onDragOut });
  useEffect(() => {
    live.current = { name, ghostLabel, onDragOut };
  });
  if (!onDragOut) return undefined;
  return (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest?.('input,[role=group]')) return;
    const sx = e.clientX;
    const sy = e.clientY;
    let ghost: HTMLDivElement | null = null;
    const move = (ev: PointerEvent) => {
      if (!ghost) {
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) <= CHIP_DRAG_THRESHOLD) return;
        ghost = document.createElement('div');
        ghost.setAttribute('data-jk', 'chip-ghost');
        ghost.className =
          'jk-panel pointer-events-none fixed z-modal flex items-center gap-2 rounded-[14px] px-3.5 py-2.5 text-[13.5px] font-semibold text-ink';
        ghost.textContent = live.current.ghostLabel(live.current.name);
        document.body.append(ghost);
      }
      ghost.style.left = `${ev.clientX + 12}px`;
      ghost.style.top = `${ev.clientY + 10}px`;
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      if (!ghost) return;
      ghost.remove();
      // the click that follows a drag does not open the panel
      const eat = (c: Event) => (c.stopPropagation(), c.preventDefault());
      window.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', eat, true), 0);
      if (ev.type === 'pointercancel' || inChipDockSpot(ev.clientX, ev.clientY, window.innerWidth)) return;
      live.current.onDragOut?.(kind, { x: ev.clientX, y: ev.clientY });
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  };
}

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
  /**
   * Called when the chip is dragged more than 6 px and let go outside the dock spot, with the point in viewport pixels.
   * The host decides whether that is over the board and puts the timer there as a card. Without it the chip does not drag.
   */
  onDragOut?: (kind: ChipKind, point: ChipDragPoint) => void;
  /** True while the timer's card is on the board: the chip is not drawn. */
  cardOut?: boolean;
  /** Visible strings. */
  labels?: Partial<TimerChipLabels>;
  /** Classes for the chip. */
  className?: string;
}

/** The timer chip at the top right: a round play and pause button and the time. The time opens the panel. */
export const TimerChip = forwardRef<HTMLDivElement, TimerChipProps>(function TimerChip(
  { seconds, running, onToggle, onOpen, open, focusing, onDragOut, cardOut, labels, className },
  ref,
) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const down = useChipDrag('timer', L.name, L.dragGhost, onDragOut);
  if (cardOut) return null;
  const time = formatTimer(seconds);
  return (
    <div
      ref={ref}
      data-jk="timer-chip"
      data-timerchip=""
      onPointerDown={down}
      title={onDragOut ? L.dragHint : undefined}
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
  /** Called when the chip is dragged more than 6 px and let go outside the dock spot (see `TimerChipProps.onDragOut`). */
  onDragOut?: (kind: ChipKind, point: ChipDragPoint) => void;
  /** True while the music's card is on the board: the chip is not drawn. */
  cardOut?: boolean;
  /** Visible strings. */
  labels?: { music?: string; volume?: string; dragGhost?: (name: string) => string; dragHint?: string };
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
  onDragOut,
  cardOut,
  labels,
  className,
}: MusicChipProps) {
  const L = {
    music: 'Music',
    volume: 'Volume',
    dragGhost: (name: string) => `${name} · drop on the board`,
    dragHint: 'Drag onto the board to make it a card',
    ...labels,
  };
  const [vol, setVol] = useState(false);
  const down = useChipDrag('music', L.music, L.dragGhost, onDragOut);
  if (cardOut) return null;
  if (!station) {
    return (
      <button
        type="button"
        data-jk="music-chip"
        data-timerchip=""
        onPointerDown={down}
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
      onPointerDown={down}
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

export interface ChipDockSpotProps {
  /** Which chip card is being dragged: names it in the text. */
  kind: ChipKind;
  /** Visible string. Default "Let go to put the timer back here". */
  label?: string;
  /** Classes. */
  className?: string;
}

/**
 * The dashed target that takes the chip's place in the top bar while its card is dragged near the top right. The host
 * shows it while `inChipDockSpot(x, y, window.innerWidth)` holds for the pointer.
 */
export function ChipDockSpot({ kind, label, className }: ChipDockSpotProps) {
  return (
    <div
      data-jk="chip-dock-spot"
      data-kind={kind}
      className={cx(
        'flex h-10 items-center gap-2 rounded-[12px] border-2 border-dashed border-acc bg-acc-soft px-3 text-[13px] font-semibold text-acc-ink',
        className,
      )}
    >
      {label ?? `Let go to put the ${kind === 'timer' ? 'timer' : 'music'} back here`}
    </div>
  );
}
