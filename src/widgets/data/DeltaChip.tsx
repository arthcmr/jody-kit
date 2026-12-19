import type { HTMLAttributes } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cx } from '../../internal/cx';
import { formatDelta, type ValueUnit } from '../../charts';

/** Words a screen reader hears for the direction. */
export interface DeltaChipLabels {
  /** Default "up". */
  up?: string;
  /** Default "down". */
  down?: string;
  /** Default "no change". */
  flat?: string;
}

export interface DeltaChipProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The signed change. `null` or a non-finite number renders nothing. */
  value: number | null | undefined;
  /** Unit of the change. Default `count`. */
  unit?: ValueUnit;
  /** With `unit: 'percent'`: the change is a difference of two percentages, written in points ("2.5 pts"), not a percent change. */
  points?: boolean;
  /** Currency prefix for `money`. */
  currency?: string | null;
  /** Which direction is good news. Without it the chip shows the direction and judges nothing. */
  goodWhen?: 'up' | 'down';
  /** What it is compared with, for example "vs last month". Muted, after the number. */
  label?: string;
  /** `soft` (default) is a tinted pill; `plain` is text only, for tight rows. */
  variant?: 'soft' | 'plain';
  /** BCP 47 locale. Default en-US. */
  locale?: string;
  /** Direction words for assistive tech. */
  labels?: DeltaChipLabels;
}

const TONE = {
  good: { soft: 'bg-state-good-soft text-state-good-ink', plain: 'text-state-good-ink' },
  crit: { soft: 'bg-state-crit-soft text-state-crit-ink', plain: 'text-state-crit-ink' },
  neutral: { soft: 'bg-state-neutral-soft text-state-neutral-ink', plain: 'text-state-neutral-ink' },
} as const;

/** What a signed change looks like: which way the arrow points, and whether that is good, bad or not judged. */
export interface DeltaReading {
  /** `up` for a positive change, `down` for a negative one, `flat` for zero. */
  dir: 'up' | 'down' | 'flat';
  /** `good` when the change goes the good way, `crit` when it goes the other way, `neutral` with no `goodWhen` or no change. */
  tone: 'good' | 'crit' | 'neutral';
}

/**
 * Reads a signed change. The arrow, the sign and the colour of a `DeltaChip` all come from this one reading of the one
 * number, so they cannot disagree: a negative change is always a down arrow with a minus sign, and it is good only
 * when `goodWhen` is `down`.
 */
export function readDelta(value: number, goodWhen?: 'up' | 'down'): DeltaReading {
  const dir = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
  return { dir, tone: !goodWhen || dir === 'flat' ? 'neutral' : dir === goodWhen ? 'good' : 'crit' };
}

/**
 * A change against an earlier value: an arrow for the direction, the signed size of the change ("-2.4 mo", "+$11K"),
 * and what it is compared with. The colour says whether the direction is good (`goodWhen`); the arrow, the sign and a
 * spoken word say the direction, so colour is never the only cue. Arrow, sign and colour are all derived from the
 * signed `value` (`readDelta`).
 */
export function DeltaChip({
  value,
  unit = 'count',
  points = false,
  currency,
  goodWhen,
  label,
  variant = 'soft',
  locale,
  labels,
  className,
  ...rest
}: DeltaChipProps) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const { dir, tone } = readDelta(value, goodWhen);
  const Icon = dir === 'up' ? ArrowUpRight : dir === 'down' ? ArrowDownRight : Minus;
  const word =
    dir === 'up' ? (labels?.up ?? 'up') : dir === 'down' ? (labels?.down ?? 'down') : (labels?.flat ?? 'no change');
  // the same signed number the arrow was read from, written with its sign
  const size = formatDelta(value, unit, currency ?? null, { locale, points });
  return (
    <span
      data-jk="delta-chip"
      data-dir={dir}
      data-tone={tone}
      className={cx('inline-flex min-w-0 items-center gap-1.5', className)}
      {...rest}
    >
      <span
        data-jk-part="change"
        className={cx(
          'inline-flex flex-none items-center gap-0.5 whitespace-nowrap text-[12px] font-semibold tabular-nums leading-none',
          variant === 'soft' && 'h-[20px] rounded-full pl-1 pr-1.5',
          TONE[tone][variant],
        )}
      >
        <Icon size={13} aria-hidden strokeWidth={2.25} />
        <span className="sr-only">{word} </span>
        {dir === 'flat' ? null : <span data-jk-part="size">{size}</span>}
      </span>
      {label && (
        <span data-jk-part="label" className="min-w-0 truncate text-[12px] text-[color:var(--mute)]" title={label}>
          {label}
        </span>
      )}
    </span>
  );
}
