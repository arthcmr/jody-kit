import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useControlProps } from './fieldContext';

/** One choice in a RadioGroup. */
export interface RadioOption {
  /** Stable value. */
  value: string;
  /** Visible text. */
  label: ReactNode;
  /** Muted second line (`radio` variant only). */
  description?: ReactNode;
  /** Cannot be picked. */
  disabled?: boolean;
  /** Tooltip, for example why it is disabled. */
  title?: string;
}

export type RadioGroupVariant = 'radio' | 'segmented' | 'choice';

export interface RadioGroupProps {
  /** The choices. */
  options: RadioOption[];
  /** Controlled value. */
  value?: string | null;
  /** Initial value when uncontrolled. */
  defaultValue?: string | null;
  /** Called with the new value. */
  onChange?: (value: string) => void;
  /** Accessible name. Use this or a surrounding Field label. */
  label?: string;
  /** `radio` circles with labels, `segmented` the Main / Small switch of the sticky bar, `choice` bordered pills. */
  variant?: RadioGroupVariant;
  /** Layout of the `radio` variant. */
  orientation?: 'vertical' | 'horizontal';
  /** Disables the whole group. */
  disabled?: boolean;
  /** Form field name; a hidden input carries the value. */
  name?: string;
  /** Marks the group invalid. */
  'aria-invalid'?: boolean;
  /** Id of the group element. */
  id?: string;
  /** Classes for the group. */
  className?: string;
}

/**
 * Single choice from a short list. Items are buttons with `role="radio"` and a roving tab stop: Arrow keys move and select
 * (wrapping, skipping disabled), Home and End jump to the ends, Space selects.
 */
export function RadioGroup({
  options,
  value: valueProp,
  defaultValue = null,
  onChange,
  label,
  variant = 'radio',
  orientation = 'vertical',
  disabled: disabledProp,
  name,
  className,
  ...rest
}: RadioGroupProps) {
  const c = useControlProps({ id: rest.id, 'aria-invalid': rest['aria-invalid'], disabled: disabledProp });
  const [value, setValue] = useControllable<string | null>({
    value: valueProp,
    defaultValue,
    onChange: onChange as ((v: string | null) => void) | undefined,
  });
  const root = useRef<HTMLDivElement | null>(null);
  const off = (o: RadioOption) => !!c.disabled || !!o.disabled;
  const tabStop = options.findIndex((o) => o.value === value && !off(o));
  const stop = tabStop >= 0 ? tabStop : options.findIndex((o) => !off(o));

  const move = (from: number, dir: 1 | -1) => {
    for (let n = 1; n <= options.length; n++) {
      const i = (from + dir * n + options.length * n) % options.length;
      if (!off(options[i]!)) return i;
    }
    return from;
  };
  const go = (i: number) => {
    const o = options[i];
    if (!o) return;
    setValue(o.value);
    root.current?.querySelectorAll<HTMLElement>('[role="radio"]')[i]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>, i: number) => {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    let next = -1;
    if (e.key === 'ArrowDown' || e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) next = move(i, 1);
    else if (e.key === 'ArrowUp' || e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) next = move(i, -1);
    else if (e.key === 'Home') next = options.findIndex((o) => !off(o));
    else if (e.key === 'End') next = options.length - 1 - [...options].reverse().findIndex((o) => !off(o));
    if (next >= 0) {
      e.preventDefault();
      go(next);
    }
  };
  const itemCls = variant === 'segmented' ? 'jk-radio-seg' : variant === 'choice' ? 'jk-radio-choice' : 'jk-radio-item';
  return (
    <div
      ref={root}
      id={c.id}
      role="radiogroup"
      data-jk="radio-group"
      data-variant={variant}
      data-orientation={orientation}
      aria-label={label}
      aria-labelledby={label ? undefined : c.labelId}
      aria-describedby={c['aria-describedby']}
      aria-invalid={c['aria-invalid']}
      aria-required={c.required || undefined}
      className={cx('jk-radiogroup', className)}
    >
      {options.map((o, i) => {
        const on = o.value === value;
        const body: ReactNode =
          variant === 'radio' ? (
            <span className="jk-check" data-shape="radio" data-disabled={off(o) || undefined}>
              <span className="jk-check-box" data-on={on} aria-hidden="true">
                <span className="jk-check-dot" />
              </span>
              <span className="jk-check-text">
                {o.label}
                {o.description && <span className="jk-check-desc">{o.description}</span>}
              </span>
            </span>
          ) : (
            o.label
          );
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={off(o)}
            tabIndex={i === stop ? 0 : -1}
            title={o.title}
            data-jk-part="item"
            className={itemCls}
            onClick={() => setValue(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {body}
          </button>
        );
      })}
      {name && <input type="hidden" name={name} value={value ?? ''} />}
    </div>
  );
}
