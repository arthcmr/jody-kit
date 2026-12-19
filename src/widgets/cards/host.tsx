import { createContext, useContext, type ReactNode } from 'react';
import type { Item } from '../../board/core/types';
import type { BriefItem } from './BriefCard';
import type { ConnectorRow } from './connectorPresets';
import type { ResultActions } from './ResultCard';

/**
 * Handlers the host app supplies to the card widgets on a board. A card on the board only gets its `item` and `api`, and
 * everything that leaves the card (connect, refresh, open a link, send) goes through here. Without a provider they do nothing.
 */
export interface CardsHost {
  brief?: {
    /** A row button of a brief card. */
    onAction?: (item: Item, row: BriefItem) => void;
    /** "See all". */
    onSeeAll?: (item: Item) => void;
    /** The black call to action. */
    onCta?: (item: Item) => void;
  };
  connector?: {
    onConnect?: (item: Item) => void;
    onPasteKey?: (item: Item, key: string) => void;
    onRefresh?: (item: Item) => void;
    onOpen?: (item: Item, row: ConnectorRow) => void;
    onDisconnect?: (item: Item) => void;
    onRowAction?: (item: Item, row: ConnectorRow, action: string) => void;
    onSeeAll?: (item: Item, url: string | undefined) => void;
    /** Slack replies. */
    onDraft?: (item: Item, row: ConnectorRow, current: string) => Promise<string | void> | string | void;
    onSend?: (item: Item, row: ConnectorRow, text: string) => Promise<void> | void;
  };
  link?: {
    onOpen?: (item: Item, url: string, e: unknown) => void;
    onShowPreview?: (item: Item) => void;
  };
  page?: {
    onOpen?: (item: Item) => void;
  };
  /** Actions of a result card, and the send row under it. */
  result?: {
    actions?: (item: Item) => ResultActions;
    footer?: (item: Item) => ReactNode;
  };
}

const Ctx = createContext<CardsHost>({});

/** Provides {@link CardsHost} handlers to the card widgets below it. */
export function CardsHostProvider({ value, children }: { value: CardsHost; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The handlers of the nearest {@link CardsHostProvider}, or an empty set. */
export function useCardsHost(): CardsHost {
  return useContext(Ctx);
}
