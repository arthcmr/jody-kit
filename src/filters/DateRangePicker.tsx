import { cx } from '../internal/cx';
import { DateRange, todayISO, type ISODate } from '../forms';
import { FilterChip, type ChipSize } from '../primitives';
import { presetRange, type DateFilterValue, type DatePreset } from './model';

/** Default order of presets. */
export const DEFAULT_DATE_PRESETS: ReadonlyArray<DatePreset> = ['today', '7d', '30d', 'custom'];

const DEFAULT_LABELS: Record<DatePreset, string> = {
  today: 'Today',
  '7d': '7 days',
  '30d': '30 days',
  custom: 'Custom',
};

export interface DateRangePresetsProps {
  /** Accessible name of the group. */
  label: string;
  /** Current value, or null for no date filter. */
  value: DateFilterValue | null;
  /** Called with the next value. Choosing the active preset again gives null. */
  onChange: (value: DateFilterValue | null) => void;
  /** Presets to show, in order (default Today, 7 days, 30 days, Custom). */
  presets?: ReadonlyArray<DatePreset>;
  /** Today, injectable for tests and stories (default: the clock). */
  today?: ISODate;
  /** Chip height: 28 or 34 (default 34). */
  size?: ChipSize;
  /** Preset names. */
  labels?: Partial<Record<DatePreset, string>>;
  /** Classes for the wrapper. */
  className?: string;
}

/** Preset chips for a date filter: Today, 7 days, 30 days and Custom. Presets end today and include it. */
export function DateRangePresets({
  label,
  value,
  onChange,
  presets = DEFAULT_DATE_PRESETS,
  today,
  size = 34,
  labels,
  className,
}: DateRangePresetsProps) {
  const names = { ...DEFAULT_LABELS, ...labels };
  return (
    <div
      role="group"
      aria-label={label}
      data-jk="date-range-presets"
      className={cx('flex flex-wrap items-center gap-1.5', className)}
    >
      {presets.map((p) => (
        <FilterChip
          key={p}
          size={size}
          selected={value?.preset === p}
          onSelectedChange={(on) => onChange(on ? presetRange(p, today ?? todayISO()) : null)}
        >
          {names[p]}
        </FilterChip>
      ))}
    </div>
  );
}

export interface DateRangePickerProps extends Omit<DateRangePresetsProps, 'className'> {
  /** Earliest day that can be picked in custom mode. */
  min?: ISODate | null;
  /** Latest day that can be picked in custom mode. */
  max?: ISODate | null;
  /** BCP 47 locale for the date fields (default: the browser's). */
  locale?: string;
  /** Names of the two date fields (default "Start date" and "End date"). */
  fieldLabels?: [string, string];
  /** Classes for the wrapper. */
  className?: string;
}

/**
 * A date range filter: preset chips, and for Custom the kit's `DateRange` (two day fields with a calendar popover).
 * The value is plain data, `{ preset, start, end }`, so the app can persist it.
 */
export function DateRangePicker({ min, max, locale, fieldLabels, className, ...presets }: DateRangePickerProps) {
  const { value, onChange, today, label } = presets;
  const custom = value?.preset === 'custom';
  return (
    <div data-jk="date-range-picker" className={cx('flex min-w-0 flex-col gap-2', className)}>
      <DateRangePresets {...presets} />
      {custom && (
        <DateRange
          label={label}
          fieldLabels={fieldLabels}
          locale={locale}
          min={min}
          max={max}
          today={today}
          value={{ start: value.start, end: value.end }}
          onChange={(r) => onChange({ preset: 'custom', start: r.start, end: r.end })}
        />
      )}
    </div>
  );
}
