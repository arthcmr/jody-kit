import type { PlayerData } from './types';

/** Size and header height of a new player card (PlayerCard.jsx `PLAYER`). */
export const PLAYER = { w: 380, h: 400, head: 40 } as const;

/**
 * The embed address for a player card, from fixed hosts only, or `''` when the data does not match (PlayerCard.jsx
 * `playerSrc`). Pass the result as the card's `src`; the kit never builds a remote address on its own.
 */
export function playerSrc(d: Pick<PlayerData, 'kind' | 'uri' | 'video'>): string {
  if (d.kind === 'spotify' && /^(playlist|album|track|artist|show|episode)\/[A-Za-z0-9]{8,40}$/.test(d.uri || '')) {
    return `https://open.spotify.com/embed/${d.uri}?utm_source=jody&theme=0`;
  }
  if (d.kind === 'youtube' && /^[A-Za-z0-9_-]{6,20}$/.test(d.video || '')) {
    return `https://www.youtube-nocookie.com/embed/${d.video}?playsinline=1&rel=0`;
  }
  return '';
}
