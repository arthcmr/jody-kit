import { createContext, useContext, type ReactNode } from 'react';
import type { Item } from '../../board/core/types';
import type { MusicBodyProps, TimerBodyProps } from './ChipBodies';

/** Which chip a card stands for. */
export type ChipKind = 'timer' | 'music';

/** Strings of the two cards. */
export interface ChipCardLabels {
  timerTitle: string;
  musicTitle: string;
  /** Timer subtitle while running. */
  running: (time: string) => string;
  /** Timer subtitle while stopped. */
  timerIdle: string;
  playing: (station: string) => string;
  paused: (station: string) => string;
  /** Music subtitle with no station. */
  musicIdle: string;
  /** Name and tooltip of the back button. */
  back: string;
}

export const CHIP_CARD_LABELS: ChipCardLabels = {
  timerTitle: 'Timer',
  musicTitle: 'Music',
  running: (time) => `Running · ${time} left`,
  timerIdle: 'Click the clock to set how long',
  playing: (station) => `Playing · ${station}`,
  paused: (station) => `Paused · ${station}`,
  musicIdle: 'Pick a station',
  back: 'Back to the top bar',
};

/**
 * What the host supplies to the timer and music cards. The kit holds no timer or player state: pass the live values
 * here and the cards (and the top-bar panel, if you use the same values) show them. Without a provider the cards read
 * `item.data` (`seconds`, `running`, `station`, `playing`) and do nothing on click.
 */
export interface ChipsHost {
  /** The timer's live state and handlers. */
  timer?: TimerBodyProps;
  /** The music's live state and handlers. Its `player` is ignored on the card: the music plays out of sight. */
  music?: MusicBodyProps;
  /** "Back to the top bar". Receives the item so the host can remove it. */
  onBack?: (kind: ChipKind, item: Item) => void;
  /** Visible strings. */
  labels?: Partial<ChipCardLabels>;
}

const Ctx = createContext<ChipsHost>({});

/** Provides {@link ChipsHost} values to the timer and music cards below it. */
export function ChipsHostProvider({ value, children }: { value: ChipsHost; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The values of the nearest {@link ChipsHostProvider}, or an empty set. */
export function useChipsHost(): ChipsHost {
  return useContext(Ctx);
}
