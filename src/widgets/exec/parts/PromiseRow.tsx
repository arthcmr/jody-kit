import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../../internal/cx';
import { Avatar } from '../../../primitives/Avatar';
import { ListRow } from '../../../primitives/ListRow';
import { StatusPill, type StatusPillTone } from '../../../primitives/StatusPill';
import type { PromiseStatus } from '../types';

/** The words for each status. */
export interface PromiseRowLabels {
  /** Default "Open". */
  open?: string;
  /** Default "Kept". */
  kept?: string;
  /** Default "At risk". */
  atRisk?: string;
  /** Default "Late". */
  late?: string;
  /** Due line, given the formatted date: default "due {date}". */
  due?: (date: string) => string;
  /** Who waits, given the name: default "for {name}". */
  to?: (name: string) => string;
  /** Shown when there is no date. Default "no date". */
  noDate?: string;
}

export interface PromiseRowProps extends Omit<HTMLAttributes<HTMLLIElement>, 'children'> {
  /** What was promised. Up to two lines; the full text is the tooltip. */
  text: string;
  /** Who promised. */
  owner: { name: string; avatar?: string };
  /** The due date, already formatted. */
  due?: string | null;
  /** Where it stands. */
  status: PromiseStatus;
  /** What is at stake, already formatted ("$310K"). */
  stake?: ReactNode;
  /** Name of the stake, muted, under it. */
  stakeLabel?: string;
  /** Who is waiting on it. */
  to?: string;
  /** Hides the owner's avatar and name (a list that is all one person's). */
  hideOwner?: boolean;
  /** Visible strings. */
  labels?: PromiseRowLabels;
}

const STATUS_TONE: Record<PromiseStatus, StatusPillTone> = {
  open: 'neutral',
  kept: 'green',
  'at-risk': 'amber',
  late: 'red',
};

/** The words for a status. */
export function promiseStatusLabel(status: PromiseStatus, labels?: PromiseRowLabels): string {
  if (status === 'kept') return labels?.kept ?? 'Kept';
  if (status === 'at-risk') return labels?.atRisk ?? 'At risk';
  if (status === 'late') return labels?.late ?? 'Late';
  return labels?.open ?? 'Open';
}

/**
 * A promise: who said they would do what, by when, where it stands and what it moves. The number and the promise
 * travel together: the stake sits at the end of the row, over the status.
 */
export function PromiseRow({
  text,
  owner,
  due,
  status,
  stake,
  stakeLabel,
  to,
  hideOwner,
  labels,
  className,
  ...rest
}: PromiseRowProps) {
  const first = owner.name.split(/\s+/)[0] ?? owner.name;
  const meta = [
    hideOwner ? null : first,
    due ? (labels?.due ?? ((d: string) => `due ${d}`))(due) : (labels?.noDate ?? 'no date'),
    to ? (labels?.to ?? ((n: string) => `for ${n}`))(to) : null,
  ].filter(Boolean);
  return (
    <li
      data-jk="promise-row"
      data-status={status}
      className={cx('min-w-0 border-t border-[color:var(--pline)] py-2.5 first:border-t-0 first:pt-0.5', className)}
      {...rest}
    >
      <ListRow
        variant="plain"
        className="!min-h-0 !items-start !rounded-none !p-0"
        leading={hideOwner ? undefined : <Avatar name={owner.name} src={owner.avatar} size="sm" />}
        title={
          <span className="line-clamp-2 text-[13.5px] leading-snug" title={text}>
            {text}
          </span>
        }
        subtitle={
          <span className="mt-0.5 block truncate text-[12px]" title={meta.join(' · ')}>
            {meta.join(' · ')}
          </span>
        }
        trailing={
          <span className="flex flex-col items-end gap-1 pl-1">
            {stake != null && (
              <span className="text-right leading-tight">
                <b data-jk-part="stake" className="block text-[13.5px] font-semibold tabular-nums text-ink">
                  {stake}
                </b>
                {stakeLabel && (
                  <span
                    className="jk-exec-hide-narrow block max-w-[11em] truncate text-[11px] text-[color:var(--mute)]"
                    title={stakeLabel}
                  >
                    {stakeLabel}
                  </span>
                )}
              </span>
            )}
            <StatusPill tone={STATUS_TONE[status]} dot className="!h-[20px] !px-2 !text-[11.5px]">
              {promiseStatusLabel(status, labels)}
            </StatusPill>
          </span>
        }
      />
    </li>
  );
}
