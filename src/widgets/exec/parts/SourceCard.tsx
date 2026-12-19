import { forwardRef } from 'react';
import { ConnectorLogo } from '../../../icons';
import { StatusPill, type StatusPillTone } from '../../../primitives/StatusPill';
import { CardFrame } from '../../data/CardFrame';

/** A source as a small card on a board: what it is, where it stands and which cards it feeds. */
export interface SourceCardProps {
  /** Name of the integration. */
  name: string;
  /** What it fills, in a few words ("Bank", "CRM"). */
  category: string;
  /** Two letters shown on the neutral tile while there is no logo. Default: the first two letters of the name. */
  monogram?: string;
  /** URL of the logo: the slot. Empty until the host supplies official artwork. */
  logo?: string;
  /** Where it stands, one or two words ("Mock", "Connected"). */
  status: string;
  /** Colour of the status. Default `neutral`. */
  statusTone?: StatusPillTone;
  /** Titles of the cards it feeds. */
  feeds: readonly string[];
  /** Heading of the list of cards. Default "Feeds". */
  feedsLabel?: string;
  /** Shown when it feeds no card. Default "No card reads it yet." */
  noneLabel?: string;
  /** Folded on the board. */
  folded?: boolean;
  className?: string;
}

/**
 * A connector as a small board card (JK-72): the neutral monogram tile with the logo slot, the name, the category,
 * a status pill and the cards it feeds. The kit draws no third-party logo: `logo` is the host's slot.
 */
export const SourceCard = forwardRef<HTMLElement, SourceCardProps>(function SourceCard(
  {
    name,
    category,
    monogram,
    logo,
    status,
    statusTone = 'neutral',
    feeds,
    feedsLabel = 'Feeds',
    noneLabel = 'No card reads it yet.',
    folded,
    className,
  },
  ref,
) {
  return (
    <CardFrame
      ref={ref}
      variant="tile"
      label={`${name}, ${category}, ${status}`}
      folded={folded}
      data-jk="exec-source"
      className={className}
    >
      <CardFrame.Header
        title={name}
        subtitle={category}
        icon={
          <ConnectorLogo
            src={logo}
            size={36}
            alt=""
            fallback={<span aria-hidden>{(monogram ?? name.slice(0, 2)).slice(0, 2)}</span>}
            className={logo ? 'rounded-[10px]' : 'jk-exec-src jk-exec-src-lg !rounded-[10px]'}
          />
        }
        actions={<StatusPill tone={statusTone}>{status}</StatusPill>}
      />
      <CardFrame.Body fade={false}>
        <p data-jk-part="feeds" className="m-0 text-[12.5px] leading-[18px] text-ink-2">
          <span className="font-semibold text-ink">{feedsLabel}</span> {feeds.length ? feeds.join(', ') : noneLabel}
        </p>
      </CardFrame.Body>
    </CardFrame>
  );
});
