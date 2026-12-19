import { forwardRef, type ChangeEvent, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react';
import { cx } from '../internal/cx';
import { useControlProps } from './fieldContext';

export interface RadioProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'onChange' | 'size' | 'children'
> {
  /** Visible label. Without it, pass `aria-label`. */
  label?: ReactNode;
  /** Muted second line under the label. */
  description?: ReactNode;
  /** Called with the radio's `value` when it becomes selected. */
  onChange?: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
  /** `md` 17px or `lg` 20px. */
  size?: 'md' | 'lg';
  /** Ring and dot color (CSS color). Default: the text color. */
  ink?: string;
  /** Classes for the wrapper label. */
  className?: string;
  /** Style for the wrapper label. */
  style?: CSSProperties;
}

/** A single native radio input in the checkbox look (round box, dot). Use RadioGroup for a managed set. */
export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
  { label, description, onChange, size = 'md', ink, className, style, disabled: disabledProp, value, ...rest },
  ref,
) {
  const c = useControlProps({
    id: rest.id,
    'aria-describedby': rest['aria-describedby'],
    'aria-invalid': rest['aria-invalid'],
    disabled: disabledProp,
  });
  const vars = { ...(ink ? { '--jk-check-ink': ink } : null), ...style } as CSSProperties;
  return (
    <label
      data-jk="radio"
      data-shape="radio"
      data-size={size}
      data-disabled={c.disabled || undefined}
      className={cx('jk-check', className)}
      style={vars}
    >
      <input
        ref={ref}
        type="radio"
        value={value}
        {...rest}
        id={c.id}
        aria-describedby={c['aria-describedby']}
        aria-invalid={c['aria-invalid']}
        disabled={c.disabled}
        onChange={(e) => onChange?.(e.target.value, e)}
        className="jk-check-input"
      />
      <span data-jk-part="box" className="jk-check-box" aria-hidden="true">
        <span className="jk-check-dot" />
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
