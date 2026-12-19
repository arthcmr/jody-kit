import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../../internal/cx';
import { Avatar } from '../../../primitives/Avatar';
import { ListRow } from '../../../primitives/ListRow';
import { TONE_SOFT, TONE_SOLID } from '../tone';
import type { Tone } from '../types';

export interface PersonPulseRowProps extends Omit<HTMLAttributes<HTMLLIElement>, 'children'> {
  /** The person. */
  who: { name: string; role?: string; avatar?: string };
  /** Short facts as chips ("2 late", "3 open"). */
  chips?: ReadonlyArray<{ label: string; tone?: Tone }>;
  /** A value at the end of the row, already formatted. */
  value?: ReactNode;
  /** Muted text at the end of the row, for example "1:1 12 d ago". */
  last?: string;
  /** One muted line under the name instead of the role. */
  note?: string;
  /** Overall judgement: a dot on the avatar, named by `toneLabel`. */
  tone?: Tone;
  /** Words for the dot ("Needs attention"). Required for the dot to be more than colour. */
  toneLabel?: string;
}

/**
 * A person with a few chips, a last-contact age and an optional value: the row of a "how is each report doing" list.
 * The dot on the avatar repeats what a chip says in words; it is never the only cue.
 */
export function PersonPulseRow({
  who,
  chips,
  value,
  last,
  note,
  tone,
  toneLabel,
  className,
  ...rest
}: PersonPulseRowProps) {
  const sub = note ?? who.role;
  return (
    <li
      data-jk="person-pulse-row"
      data-tone={tone}
      className={cx('min-w-0 border-t border-[color:var(--pline)] py-2.5 first:border-t-0 first:pt-0.5', className)}
      {...rest}
    >
      <ListRow
        variant="plain"
        truncate
        className="!min-h-0 !rounded-none !p-0"
        leading={
          <span className="relative inline-flex">
            <Avatar name={who.name} src={who.avatar} size="sm" />
            {tone && tone !== 'neutral' && (
              <i
                data-jk-part="dot"
                role={toneLabel ? 'img' : undefined}
                aria-label={toneLabel}
                aria-hidden={toneLabel ? undefined : true}
                className="absolute -bottom-0.5 -right-0.5 block h-[10px] w-[10px] rounded-full"
                style={{ background: TONE_SOLID[tone], boxShadow: '0 0 0 2px var(--panel)' }}
              />
            )}
          </span>
        }
        title={
          <span className="block truncate text-[13.5px] font-medium" title={who.name}>
            {who.name}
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
          <span className="flex max-w-[15em] items-center gap-2">
            {chips?.length ? (
              <span data-jk-part="chips" className="flex min-w-0 flex-wrap items-center justify-end gap-1">
                {chips.map((c, i) => (
                  <span
                    key={`${c.label}-${i}`}
                    title={c.label}
                    className={cx(
                      'max-w-[9em] truncate rounded-full px-1.5 py-[3px] text-[11px] font-semibold leading-[1.15]',
                      TONE_SOFT[c.tone ?? 'neutral'],
                      i > 0 && 'jk-exec-hide-narrow',
                    )}
                  >
                    {c.label}
                  </span>
                ))}
              </span>
            ) : null}
            {last && (
              <span
                data-jk-part="last"
                className="jk-exec-hide-narrow whitespace-nowrap text-[12px] text-[color:var(--mute)]"
              >
                {last}
              </span>
            )}
            {value != null && (
              <b data-jk-part="value" className="text-[13.5px] font-semibold tabular-nums text-ink">
                {value}
              </b>
            )}
          </span>
        }
      />
    </li>
  );
}
