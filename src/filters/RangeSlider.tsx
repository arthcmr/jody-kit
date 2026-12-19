import { useId } from 'react';
import { cx } from '../internal/cx';
import { useControllable } from '../internal/controllable';
import { Range, RangeDual } from '../forms';

interface RangeSliderBase {
  /** Visible name of the slider. Also the accessible name. */
  label: string;
  /** Lowest value (default 0). */
  min?: number;
  /** Highest value (default 100). */
  max?: number;
  /** Step (default 1). */
  step?: number;
  /** Formats a value for the readout and the spoken text (default `String`). */
  format?: (value: number) => string;
  /** Show the lowest and highest value under the track (default true). */
  showBounds?: boolean;
  /** Hide the label row (the name stays available to screen readers). */
  hideLabel?: boolean;
  /** Disables the slider. */
  disabled?: boolean;
  /** Classes for the wrapper. */
  className?: string;
}

export interface RangeSliderSingleProps extends RangeSliderBase {
  /** One thumb (default). */
  dual?: false;
  /** Controlled value. */
  value?: number;
  /** Initial value when uncontrolled. */
  defaultValue?: number;
  /** Called with the new value. */
  onChange?: (value: number) => void;
}

export interface RangeSliderDualProps extends RangeSliderBase {
  /** Two thumbs: a lower and an upper bound. */
  dual: true;
  /** Controlled `[low, high]`. */
  value?: [number, number];
  /** Initial value when uncontrolled. */
  defaultValue?: [number, number];
  /** Called with the new pair. */
  onChange?: (value: [number, number]) => void;
  /** Smallest gap between the thumbs (default 0). */
  minDistance?: number;
  /** Names of the two thumbs (default "<label> minimum" and "<label> maximum"). */
  thumbLabels?: [string, string];
}

export type RangeSliderProps = RangeSliderSingleProps | RangeSliderDualProps;

/**
 * A labelled numeric slider with a live readout, single or dual thumb, built on the kit's `Range` and `RangeDual`.
 * Keyboard: arrows step, PageUp and PageDown move a tenth of the span, Home and End jump to the ends.
 */
export function RangeSlider(props: RangeSliderProps) {
  const {
    label,
    min = 0,
    max = 100,
    step = 1,
    format = String,
    showBounds = true,
    hideLabel,
    disabled,
    className,
  } = props;
  const labelId = useId();
  const [single, setSingle] = useControllable<number>({
    value: props.dual ? undefined : props.value,
    defaultValue: props.dual ? min : (props.defaultValue ?? min),
    onChange: props.dual ? undefined : props.onChange,
  });
  const [pair, setPair] = useControllable<[number, number]>({
    value: props.dual ? props.value : undefined,
    defaultValue: props.dual ? (props.defaultValue ?? [min, max]) : [min, max],
    onChange: props.dual ? props.onChange : undefined,
  });
  const readout = props.dual ? `${format(pair[0])} to ${format(pair[1])}` : format(single);
  return (
    <div
      data-jk="range-slider"
      data-dual={props.dual ? 'true' : undefined}
      className={cx('flex min-w-0 flex-col gap-1.5', className)}
    >
      <div className={cx('flex items-baseline justify-between gap-3', hideLabel && 'sr-only')}>
        <span id={labelId} className="text-[13px] font-medium text-ink-2">
          {label}
        </span>
        <output data-jk-part="value" className="text-[13px] tabular-nums text-mute">
          {readout}
        </output>
      </div>
      {props.dual ? (
        <RangeDual
          label={label}
          min={min}
          max={max}
          step={step}
          minDistance={props.minDistance}
          thumbLabels={props.thumbLabels ?? [`${label} minimum`, `${label} maximum`]}
          value={pair}
          onChange={setPair}
          disabled={disabled}
        />
      ) : (
        <Range
          label={label}
          min={min}
          max={max}
          step={step}
          value={single}
          onChange={setSingle}
          valueText={format}
          disabled={disabled}
        />
      )}
      {showBounds && (
        <div aria-hidden="true" className="flex justify-between text-[12px] tabular-nums text-mute">
          <span>{format(min)}</span>
          <span>{format(max)}</span>
        </div>
      )}
    </div>
  );
}
