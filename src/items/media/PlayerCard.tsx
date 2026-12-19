import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx';
import { PLAYER } from './player';
import type { PlayerItem } from './types';

/** Visible strings of a player card, with English defaults. */
export interface PlayerCardLabels {
  /** Header text for a Spotify player (default `Spotify`). */
  spotify?: string;
  /** Header text for a YouTube player (default `Lofi Girl`). */
  youtube?: string;
  /** Shown when there is no `src` (default `This player can't be shown.`). */
  unavailable?: string;
  /** Shown instead of the frame while `stopped` (default `Stopped.`). */
  stopped?: string;
  /** Accessible title of the Spotify frame (default `Spotify player`). */
  spotifyFrame?: string;
  /** Accessible title of the YouTube frame (default `Lofi Girl live`). */
  youtubeFrame?: string;
}

export interface PlayerCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The board item; `item.data.kind` picks the header mark and label. */
  item: PlayerItem;
  /** Embed address (see `playerSrc`). Nothing remote is rendered unless this is set. */
  src?: string;
  /**
   * The item is being deleted or is in the Archive (D-122): the frame is dropped, so playback stops, and the card says
   * `labels.stopped`. Default false.
   */
  stopped?: boolean;
  /** Draws the frame instead of the default iframe (stories use a static placeholder). Fill the parent. */
  renderFrame?: (src: string) => ReactNode;
  /** Header mark replacing the built-in one. */
  logo?: ReactNode;
  /** Visible strings. */
  labels?: PlayerCardLabels;
}

/** The Spotify disc: three arcs on green (the real mark is an image the app can pass as `logo`). */
function SpotifyMark() {
  return (
    <span className="jk-player-mark" data-kind="spotify" aria-hidden>
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      >
        <path d="M4 8.5c5-1.6 11-1 16 1.6M5 13c4.2-1.2 9-.8 13 1.5M6 17c3.4-.9 6.6-.6 9.6 1" />
      </svg>
    </span>
  );
}

/** A music or video player on the board: a black shell with a header bar and the embed under it. */
export const PlayerCard = forwardRef<HTMLDivElement, PlayerCardProps>(function PlayerCard(
  { item, src, stopped = false, renderFrame, logo, labels, className, ...rest },
  ref,
) {
  const L = {
    spotify: 'Spotify',
    youtube: 'Lofi Girl',
    unavailable: "This player can't be shown.",
    stopped: 'Stopped.',
    spotifyFrame: 'Spotify player',
    youtubeFrame: 'Lofi Girl live',
    ...labels,
  };
  const spotify = item.data.kind === 'spotify';
  const label = item.data.label || (spotify ? L.spotify : L.youtube);
  return (
    <div
      ref={ref}
      data-jk="player-card"
      data-kind={item.data.kind}
      data-stopped={stopped ? '' : undefined}
      className={cx('jk-player', className)}
      {...rest}
    >
      <div data-jk-part="head" className="jk-player-head" style={{ height: PLAYER.head }}>
        {logo ??
          (spotify ? (
            <SpotifyMark />
          ) : (
            <span className="jk-player-mark" data-kind="youtube" aria-hidden>
              ▶
            </span>
          ))}
        {label}
      </div>
      <div data-jk-part="body" className="jk-player-body">
        {src && !stopped ? (
          (renderFrame?.(src) ?? (
            <iframe
              key={src}
              src={src}
              title={spotify ? L.spotifyFrame : L.youtubeFrame}
              allow="autoplay; encrypted-media; clipboard-write; picture-in-picture"
              className="jk-webframe"
            />
          ))
        ) : (
          <p className="jk-player-note">{stopped ? L.stopped : L.unavailable}</p>
        )}
      </div>
    </div>
  );
});
