import { createContext, useContext, useMemo, type MouseEvent, type ReactNode } from 'react';
import type { LinkPreview } from './types';

/** What the Links card asks the host for. Every member is optional; the defaults are safe without a host. */
export interface LinkSetServices {
  /** Reads a page's preview (the app's links/og.js). Resolve null when there is none. Default: none. */
  fetchPreview?: (url: string, signal: AbortSignal) => Promise<LinkPreview | null>;
  /** The web pages open in this window. Default: none, and "Add open tabs" is hidden. */
  addOpenTabs?: () => Promise<Array<{ url: string; title?: string }>>;
  /** Shows "Add open tabs" (default: true when `addOpenTabs` is given). */
  canAddOpenTabs?: boolean;
  /** Opens a link. Default: a new browser tab. `event` carries modifier keys (cmd-click opens split view in the app). */
  openUrl?: (url: string, event?: MouseEvent) => void;
  /** Opens a link on the board, like a browser window (the card's hover button). Hidden when absent. */
  openOnBoard?: (url: string, linkId: string) => void;
  /** False while the host may not read pages yet: shows "Show previews". Default true. */
  canPreview?: boolean;
  /** Asks for the permission to read pages; resolves true when granted. */
  requestPreviews?: () => Promise<boolean>;
  /** Short messages ("Added 3 open tabs"). Default: none. */
  notify?: (message: string) => void;
}

const defaultOpen = (url: string) => {
  if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener');
};

const Ctx = createContext<LinkSetServices>({});

export interface LinkSetProviderProps {
  /** The host's services. */
  services: LinkSetServices;
  /** The board. */
  children?: ReactNode;
}

/** Gives every Links card and link tile below it the host's preview, tabs and open callbacks. */
export function LinkSetProvider({ services, children }: LinkSetProviderProps) {
  return <Ctx.Provider value={services}>{children}</Ctx.Provider>;
}

/** Resolved services with defaults. `override` (a prop) wins member by member. */
export function useLinkSetServices(
  override?: LinkSetServices,
): Required<Pick<LinkSetServices, 'openUrl' | 'canPreview' | 'canAddOpenTabs'>> & LinkSetServices {
  const ctx = useContext(Ctx);
  return useMemo(() => {
    const s = { ...ctx, ...override };
    return {
      ...s,
      openUrl: s.openUrl || defaultOpen,
      canPreview: s.canPreview ?? true,
      canAddOpenTabs: s.canAddOpenTabs ?? !!s.addOpenTabs,
    };
  }, [ctx, override]);
}
