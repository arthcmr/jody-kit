import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { useControlProps } from './fieldContext';

/** One color in a swatch row. */
export interface SwatchColor {
  /** Stable key, returned by `onChange` (a palette key or the hex itself). */
  key: string;
  /** CSS color of the swatch. */
  value: string;
  /** Name for screen readers and the tooltip. */
  label: string;
  /** Optional deeper edge color drawn as a 1px inset ring. */
  edge?: string;
}

export interface ColorSwatchesProps {
  /** The colors, in order. */
  colors: SwatchColor[];
  /** Key of the chosen color, or null when none or mixed. */
  value?: string | null;
  /** Called with the key and the color object. */
  onChange?: (key: string, color: SwatchColor) => void;
  /** `md` 28px (picker grid), `sm` 24px (quick swatches), `lg` 36px. */
  size?: 'sm' | 'md' | 'lg';
  /** `circle` or `rounded`. */
  shape?: 'circle' | 'rounded';
  /** Fixed number of columns. Without it the row wraps. */
  columns?: number;
  /** Accessible name of the group. */
  label?: string;
  /** `auto`: arrow keys select (radio group). `manual`: arrow keys only move focus; Space or Enter selects. */
  activation?: 'auto' | 'manual';
  /** Extra items after the swatches (for example the custom color button), laid out in the same grid. */
  trailing?: ReactNode;
  /** Color of the gap between a selected swatch and its ring (CSS color). Default: the panel color. */
  ringOffset?: string;
  /** Disables all swatches. */
  disabled?: boolean;
  /** Id of the group element. */
  id?: string;
  /** Classes for the group. */
  className?: string;
}

/**
 * One swatch row for every color choice in the app (sticky bar, inspector, section bar). A radio group of round or
 * rounded swatches with a roving tab stop and arrow-key navigation across rows and columns.
 */
export function ColorSwatches({
  colors,
  value = null,
  onChange,
  size = 'md',
  shape = 'circle',
  columns,
  label,
  activation = 'auto',
  trailing,
  ringOffset,
  disabled: disabledProp,
  className,
  ...rest
}: ColorSwatchesProps) {
  const c = useControlProps({ id: rest.id, disabled: disabledProp });
  const root = useRef<HTMLDivElement | null>(null);
  const checked = colors.findIndex((x) => x.key === value);
  const stop = checked >= 0 ? checked : 0;
  const cols = columns ?? colors.length;
  const focusAt = (i: number) => root.current?.querySelectorAll<HTMLElement>('[data-jk-part="swatch"]')[i]?.focus();
  const go = (i: number) => {
    const n = Math.max(0, Math.min(colors.length - 1, i));
    focusAt(n);
    if (activation === 'auto') onChange?.(colors[n]!.key, colors[n]!);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>, i: number) => {
    const map: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols };
    if (e.key in map) {
      e.preventDefault();
      const t = map[e.key]!;
      if (t >= 0 && t < colors.length) go(t);
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') go(t < 0 ? colors.length - 1 : 0);
    } else if (e.key === 'Home') (e.preventDefault(), go(0));
    else if (e.key === 'End') (e.preventDefault(), go(colors.length - 1));
  };
  const style = {
    ...(columns ? { '--jk-cols': columns } : null),
    ...(ringOffset ? { '--jk-swatch-offset': ringOffset } : null),
  } as CSSProperties;
  return (
    <div
      ref={root}
      id={c.id}
      role="radiogroup"
      aria-label={label}
      aria-labelledby={label ? undefined : c.labelId}
      data-jk="color-swatches"
      data-flow={columns ? undefined : 'wrap'}
      className={cx('jk-swatches', className)}
      style={style}
    >
      {colors.map((col, i) => (
        <button
          key={col.key}
          type="button"
          role="radio"
          data-jk-part="swatch"
          data-size={size}
          data-shape={shape}
          aria-checked={i === checked}
          aria-label={col.label}
          title={col.label}
          disabled={c.disabled}
          tabIndex={i === stop ? 0 : -1}
          className="jk-swatch"
          style={
            { '--jk-swatch-bg': col.value, ...(col.edge ? { '--jk-swatch-edge': col.edge } : null) } as CSSProperties
          }
          onClick={() => onChange?.(col.key, col)}
          onKeyDown={(e) => onKeyDown(e, i)}
        />
      ))}
      {trailing}
    </div>
  );
}
