import { createContext, useContext, type ReactNode } from 'react';
import type { ExecLabels } from './labels';
import type { AnyExecCardSpec, ExecCardState, ExecSource, ExecVariant, Who } from './types';

/**
 * What a host supplies to the `exec` board items below it. The kit holds no company data: the host answers, per card
 * id, with the data (in the card's own schema), its state, its owner and its sources. Every member is optional; without
 * a provider a card reads `item.data` (`data`, `state`) and otherwise shows its empty state.
 */
export interface ExecHost {
  /** The data of a card, in that card's schema, or undefined when there is none. */
  dataFor?: (cardId: string) => unknown;
  /** Body state of a card. Default: `ready` with data, else `empty`. */
  stateFor?: (cardId: string) => ExecCardState['state'] | undefined;
  /** Who is accountable for the card's number. */
  ownerOf?: (cardId: string) => Who | undefined;
  /** Where the card's data came from. */
  sourcesOf?: (cardId: string) => readonly ExecSource[] | undefined;
  /** When the card's data was read, epoch ms. */
  asOf?: (cardId: string) => number | undefined;
  /** The current time, epoch ms. Default: the nearest `ClockProvider`, else the real clock. */
  now?: () => number;
  /** Called by the retry button of a card's error state. The button shows only with it. */
  onRetry?: (cardId: string) => void;
  /** Called when a card's take or treatment is switched in its header. The switch shows only with it. */
  onVariantChange?: (itemId: string, next: ExecVariant) => void;
  /** Card specs by id, when the host adds or replaces cards. Default: the kit's registry. */
  specs?: readonly AnyExecCardSpec[];
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  /** IANA zone for dates. Default the runtime's zone. */
  timeZone?: string;
  /** Visible strings. */
  labels?: Partial<ExecLabels>;
}

const Ctx = createContext<ExecHost>({});

/** Provides {@link ExecHost} answers to the `exec` cards below it. */
export function ExecHostProvider({ value, children }: { value: ExecHost; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The answers of the nearest {@link ExecHostProvider}, or an empty set. */
export function useExecHost(): ExecHost {
  return useContext(Ctx);
}
