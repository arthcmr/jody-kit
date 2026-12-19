import { useRef, type HTMLAttributes } from 'react';
import { cx } from '../../../internal/cx';
import { formatDate } from '../../../charts';
import { ConnectorLogo } from '../../../icons';
import { Avatar } from '../../../primitives/Avatar';
import { fmtTime } from '../../../primitives/time';
import { useNow } from '../../../internal/clock';
import { useIsomorphicLayoutEffect } from '../../../internal/useEvent';

/** A source mark: a name, a two-letter monogram and the logo slot. */
export interface ProvenanceSource {
  /** Stable id. */
  id: string;
  /** Name of the source. */
  name: string;
  /** Two letters shown on the neutral tile while there is no logo. Default: the first two letters of the name. */
  monogram?: string;
  /** URL of the logo: the slot. Empty until the host supplies official artwork. */
  logo?: string;
  /** False when it is not connected: the tile is dashed and dimmed. */
  connected?: boolean;
}

export interface ProvenanceRowLabels {
  /** Names the owner for assistive tech: default "Owner: {name}". */
  owner?: (name: string) => string;
  /** Names the list of sources. Default "Sources". */
  sources?: string;
  /** Names a source that is not connected: default "{name}, not connected". */
  notConnected?: (name: string) => string;
  /** The time line, given the formatted time: default "As of {time}". */
  asOf?: (time: string) => string;
  /** The time line on a narrow card, given the short time ("9:38"): default the time alone. */
  asOfShort?: (time: string) => string;
  /** The count of sources past `maxSources`: default "+{n}". */
  more?: (n: number) => string;
}

export interface ProvenanceRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Who is accountable for the number. */
  owner?: { name: string; role?: string; avatar?: string } | null;
  /** Where the data came from. */
  sources?: readonly ProvenanceSource[];
  /** When the data was read, epoch ms. */
  asOf?: number | null;
  /** Current time, epoch ms. Default: the nearest `ClockProvider`, else the real clock. */
  now?: number;
  /** Most source tiles shown before "+n". Default 4. */
  maxSources?: number;
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  /** IANA zone. Default the runtime's zone. */
  timeZone?: string;
  /** Visible strings. */
  labels?: ProvenanceRowLabels;
}

const HALF_DAY = 12 * 3_600_000;

/** A time without its day period, for the narrowest footer: "9:38". */
function shortTime(t: number, locale: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone })
    .formatToParts(t)
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim();
}

/**
 * Steps a footer through its narrower forms until the owner's name is shown in full: 0 everything, 1 without the
 * role, 2 with the short time. Past 2 the name truncates (its tooltip holds it). Runs on the DOM, never re-renders.
 */
function fitRow(el: HTMLElement) {
  const name = el.querySelector<HTMLElement>('[data-jk-part="owner-name"]');
  for (const level of ['0', '1', '2']) {
    el.dataset.fit = level;
    if (!name || name.scrollWidth <= name.clientWidth + 0.5) return;
  }
}

/**
 * Who owns a card's number, where it came from and when: the quiet last line of a data card. Each source is a neutral
 * monogram tile with a logo slot (`logo`); the kit draws no third-party logos itself. On a narrow card the row gives
 * way in a fixed order: the owner's role goes first, then the time shortens ("9:38"), and only then is the owner's
 * name truncated.
 */
export function ProvenanceRow({
  owner,
  sources,
  asOf,
  now: nowProp,
  maxSources = 4,
  locale,
  timeZone,
  labels,
  className,
  ...rest
}: ProvenanceRowProps) {
  const now = useNow(nowProp);
  const ref = useRef<HTMLDivElement>(null);
  // the name never gives way before the role and the long time: measure, then step down (`fitRow`)
  useIsomorphicLayoutEffect(() => {
    if (ref.current) fitRow(ref.current);
  });
  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => fitRow(el));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const shown = sources?.slice(0, maxSources) ?? [];
  const extra = (sources?.length ?? 0) - shown.length;
  const known = asOf !== null && asOf !== undefined && Number.isFinite(asOf);
  const recent = known && Math.abs(now - asOf) < HALF_DAY;
  const time = !known
    ? null
    : recent
      ? fmtTime(asOf, { locale: locale ?? 'en-US', timeZone })
      : formatDate(asOf, 'day', { locale, timeZone });
  const short = !known ? null : recent ? shortTime(asOf, locale ?? 'en-US', timeZone) : time;
  return (
    <div ref={ref} data-jk="provenance-row" className={cx('jk-exec-prov', className)} {...rest}>
      {owner && (
        <span
          data-jk-part="owner"
          className="flex min-w-0 flex-1 items-center gap-1.5"
          title={owner.role ? `${owner.name}, ${owner.role}` : owner.name}
        >
          <Avatar
            name={owner.name}
            src={owner.avatar}
            size="xs"
            label={(labels?.owner ?? ((n) => `Owner: ${n}`))(owner.name)}
            className="!h-5 !w-5 !text-[9px]"
          />
          <span data-jk-part="owner-name" className="min-w-0 truncate text-ink-2">
            {owner.name}
          </span>
          {owner.role && (
            <span data-jk-part="owner-role" className="jk-exec-prov-role min-w-0 flex-none truncate">
              {owner.role}
            </span>
          )}
        </span>
      )}
      {!owner && <span className="flex-1" />}
      {shown.length > 0 && (
        <ul
          data-jk-part="sources"
          aria-label={labels?.sources ?? 'Sources'}
          className="m-0 flex flex-none list-none items-center gap-1 p-0"
        >
          {shown.map((s) => {
            const off = s.connected === false;
            const name = off ? (labels?.notConnected ?? ((n) => `${n}, not connected`))(s.name) : s.name;
            return (
              <li key={s.id} title={name} data-off={off ? '' : undefined} className="flex">
                <ConnectorLogo
                  src={s.logo}
                  size={20}
                  alt={name}
                  fallback={<span aria-hidden>{(s.monogram ?? s.name.slice(0, 2)).slice(0, 2)}</span>}
                  className={s.logo ? 'rounded-[5px]' : 'jk-exec-src !rounded-[6px]'}
                />
              </li>
            );
          })}
          {extra > 0 && (
            <li data-jk-part="more" className="pl-0.5 text-[11.5px] tabular-nums">
              {(labels?.more ?? ((n) => `+${n}`))(extra)}
            </li>
          )}
        </ul>
      )}
      {time && (
        <span
          data-jk-part="as-of"
          title={(labels?.asOf ?? ((t) => `As of ${t}`))(time)}
          className="jk-exec-prov-asof flex-none whitespace-nowrap tabular-nums"
        >
          <span className="jk-exec-prov-asof-long">{(labels?.asOf ?? ((t) => `As of ${t}`))(time)}</span>
          <span className="jk-exec-prov-asof-short">{(labels?.asOfShort ?? ((t) => t))(short ?? time)}</span>
        </span>
      )}
    </div>
  );
}
