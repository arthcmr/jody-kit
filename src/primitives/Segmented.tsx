import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cx } from '../internal/cx';

export interface SegmentedOption<V extends string = string> {
  /** Value passed to `onChange`. */
  value: V;
  /** Visible label (also the accessible name when `iconOnly`). */
  label: ReactNode;
  /** Optional leading icon. */
  icon?: ReactNode;
  /** Accessible name override, for icon only options whose label is not a string. */
  ariaLabel?: string;
  /** Disables the option. */
  disabled?: boolean;
}

/** `ink`: the selected option is an ink fill. `thumb`: a panel thumb slides under the selected option. */
export type SegmentedVariant = 'ink' | 'thumb';

export interface SegmentedProps<V extends string = string> extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'onChange' | 'children' | 'defaultValue'
> {
  /** The options, in order. */
  options: ReadonlyArray<SegmentedOption<V>>;
  /** Selected value. */
  value: V;
  /** Called with the new value on click or arrow key (selection follows focus). */
  onChange: (value: V) => void;
  /** Look. Defaults to `ink`. */
  variant?: SegmentedVariant;
  /** `md` (default) or the compact `sm`. */
  size?: 'sm' | 'md';
  /** Show only the icons; labels become `aria-label` and `title`. */
  iconOnly?: boolean;
  /** Accessible name of the group. */
  'aria-label'?: string;
}

interface Thumb {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Radio group styled as a segmented control, with arrow, Home and End keys and a roving tabindex. */
export function Segmented<V extends string = string>({
  options,
  value,
  onChange,
  variant = 'ink',
  size = 'md',
  iconOnly = false,
  className,
  style,
  ...rest
}: SegmentedProps<V>) {
  const ref = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<Thumb | null>(null);

  const measure = useCallback(() => {
    if (variant !== 'thumb') return;
    const el = ref.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!el || el.offsetWidth === 0) {
      setThumb(null);
      return;
    }
    setThumb((t) =>
      t && t.x === el.offsetLeft && t.y === el.offsetTop && t.w === el.offsetWidth && t.h === el.offsetHeight
        ? t
        : { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight },
    );
  }, [variant]);

  useLayoutEffect(measure, [measure, value, options, size, iconOnly]);
  useLayoutEffect(() => {
    if (variant !== 'thumb' || typeof ResizeObserver === 'undefined' || !ref.current) return;
    const ro = new ResizeObserver(measure);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [variant, measure]);

  const enabled = options.filter((o) => !o.disabled);
  const current = enabled.find((o) => o.value === value) ?? enabled[0];

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const active = (document.activeElement as HTMLElement | null)?.dataset.value;
    const i = enabled.findIndex((o) => o.value === active);
    const from =
      i < 0
        ? Math.max(
            0,
            enabled.findIndex((o) => o === current),
          )
        : i;
    let next: number;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (from + 1) % enabled.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (from - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = enabled.length - 1;
    else return;
    const target = enabled[next];
    if (!target) return;
    e.preventDefault();
    onChange(target.value);
    ref.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(target.value)}"]`)?.focus();
  };

  const thumbStyle: CSSProperties | undefined = thumb
    ? ({
        '--jk-thumb-x': `${thumb.x}px`,
        '--jk-thumb-y': `${thumb.y}px`,
        '--jk-thumb-w': `${thumb.w}px`,
        '--jk-thumb-h': `${thumb.h}px`,
      } as CSSProperties)
    : undefined;

  return (
    <div
      ref={ref}
      role="radiogroup"
      data-jk="segmented"
      data-variant={variant}
      data-size={size}
      data-icon-only={iconOnly ? 'true' : undefined}
      data-thumb={thumb ? 'true' : undefined}
      onKeyDown={onKey}
      className={cx('jk-seg', className)}
      style={{ ...thumbStyle, ...style }}
      {...rest}
    >
      {variant === 'thumb' && thumb && <span aria-hidden="true" data-jk-part="thumb" className="jk-seg-thumb" />}
      {options.map((o) => {
        const on = o.value === value;
        const name = o.ariaLabel ?? (typeof o.label === 'string' ? o.label : undefined);
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            data-value={o.value}
            aria-checked={on}
            aria-label={iconOnly ? name : undefined}
            title={iconOnly ? name : undefined}
            tabIndex={current?.value === o.value ? 0 : -1}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className="jk-seg-btn focus-ring"
          >
            {o.icon}
            {!iconOnly && o.label}
          </button>
        );
      })}
    </div>
  );
}
