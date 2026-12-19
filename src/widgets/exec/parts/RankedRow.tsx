import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../../internal/cx';
import { Avatar } from '../../../primitives/Avatar';
import { ListRow } from '../../../primitives/ListRow';
import { Progress } from '../../../primitives/Progress';
import { TONE_PROGRESS, TONE_SOFT, TONE_TEXT } from '../tone';
import type { Tone } from '../types';

export interface RankedRowProps extends Omit<HTMLAttributes<HTMLLIElement>, 'children'> {
  /** Main text. One line; the full text is the tooltip. */
  label: string;
  /** Second line, muted. */
  sub?: string;
  /** The value at the end of the row, already formatted. */
  value: ReactNode;
  /** Length of the bar under the row, 0 to 1. No bar without it. */
  share?: number;
  /** A reference tick on the bar, 0 to 1 (the usual level, the plan). */
  mark?: number;
  /** Name of the reference tick, for its tooltip. */
  markLabel?: string;
  /** Judgement: colours the bar, the value and the status word. Default `neutral`. */
  tone?: Tone;
  /** A person in front of the row. */
  who?: { name: string; avatar?: string };
  /** A status word after the label. */
  status?: string;
}

/**
 * A row of a ranked list: an optional person, a label over a muted line, a value at the end, and an optional bar with
 * a reference tick underneath. The bar is decoration (the value is text); the tone is carried by the status word too.
 */
export function RankedRow({
  label,
  sub,
  value,
  share,
  mark,
  markLabel,
  tone = 'neutral',
  who,
  status,
  className,
  ...rest
}: RankedRowProps) {
  return (
    <li
      data-jk="ranked-row"
      data-tone={tone}
      className={cx('min-w-0 border-t border-[color:var(--pline)] py-2 first:border-t-0 first:pt-0.5', className)}
      {...rest}
    >
      <ListRow
        variant="plain"
        density="compact"
        truncate
        className="!min-h-0 !rounded-none !p-0"
        leading={who ? <Avatar name={who.name} src={who.avatar} size="xs" /> : undefined}
        title={
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate text-[13.5px]" title={label}>
              {label}
            </span>
            {status && (
              <span
                data-jk-part="status"
                title={status}
                className={cx(
                  'jk-exec-hide-tight max-w-[9em] flex-none truncate rounded-full px-1.5 py-[2px] text-[11px] font-semibold leading-[1.2]',
                  TONE_SOFT[tone],
                )}
              >
                {status}
              </span>
            )}
          </span>
        }
        subtitle={
          sub ? (
            <span className="block truncate text-[12px]" title={sub}>
              {sub}
            </span>
          ) : undefined
        }
        trailing={
          <b data-jk-part="value" className={cx('text-[13.5px] font-semibold tabular-nums', TONE_TEXT[tone])}>
            {value}
          </b>
        }
      />
      {share !== undefined && (
        <Progress
          aria-hidden
          className="mt-1.5"
          size="xs"
          max={1}
          value={share}
          tone={TONE_PROGRESS[tone]}
          marker={mark}
          markerLabel={markLabel}
        />
      )}
    </li>
  );
}
