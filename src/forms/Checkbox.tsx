import {
  forwardRef,
  useEffect,
  useRef,
  type ChangeEvent,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { useControlProps } from './fieldContext';

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'onChange' | 'size' | 'children'
> {
  /** Visible label. Without it, pass `aria-label`. */
  label?: ReactNode;
  /** Muted second line under the label. */
  description?: ReactNode;
  /** Called with the new checked state and the event. */
  onChange?: (checked: boolean, event: ChangeEvent<HTMLInputElement>) => void;
  /** Shows the dash state (some but not all). It clears when the user toggles. */
  indeterminate?: boolean;
  /** `md` is the 17px sub-note box, `lg` is 20px. */
  size?: 'md' | 'lg';
  /** Box and fill color (CSS color). Default: the text color. Use on colored cards. */
  ink?: string;
  /** Color of the check mark (CSS color). Default: the panel color. */
  tickColor?: string;
  /** Classes for the wrapper label. */
  className?: string;
  /** Classes for the native input. */
  inputClassName?: string;
  /** Style for the wrapper label. */
  style?: CSSProperties;
}

/** Checkbox in the sub-note look from items/Sticky.jsx: a native input, a 17px box with a 1.6px border and a drawn check. */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  {
    label,
    description,
    onChange,
    indeterminate = false,
    size = 'md',
    ink,
    tickColor,
    className,
    inputClassName,
    style,
    disabled: disabledProp,
    ...rest
  },
  ref,
) {
  const c = useControlProps({
    id: rest.id,
    'aria-describedby': rest['aria-describedby'],
    'aria-invalid': rest['aria-invalid'],
    required: rest.required,
    disabled: disabledProp,
  });
  const own = useRef<HTMLInputElement | null>(null);
  const merged = useMergedRefs<HTMLInputElement>(ref, own);
  useEffect(() => {
    if (own.current) own.current.indeterminate = indeterminate;
  });
  const vars = {
    ...(ink ? { '--jk-check-ink': ink } : null),
    ...(tickColor ? { '--jk-check-bg': tickColor } : null),
    ...style,
  } as CSSProperties;
  return (
    <label
      data-jk="checkbox"
      data-size={size}
      data-disabled={c.disabled || undefined}
      className={cx('jk-check', className)}
      style={vars}
    >
      <input
        ref={merged}
        type="checkbox"
        {...rest}
        id={c.id}
        aria-describedby={c['aria-describedby']}
        aria-invalid={c['aria-invalid']}
        aria-checked={indeterminate ? 'mixed' : undefined}
        required={c.required}
        disabled={c.disabled}
        onChange={(e) => onChange?.(e.target.checked, e)}
        className={cx('jk-check-input', inputClassName)}
      />
      <span data-jk-part="box" className="jk-check-box" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="jk-check-glyph jk-check-tick absolute">
          <path d="M5 12l5 5 9-10" />
        </svg>
        <svg viewBox="0 0 24 24" className="jk-check-glyph jk-check-dash absolute">
          <path d="M6 12h12" />
        </svg>
      </span>
      {(label || description) && (
        <span className="jk-check-text">
          {label}
          {description && <span className="jk-check-desc">{description}</span>}
        </span>
      )}
    </label>
  );
});
