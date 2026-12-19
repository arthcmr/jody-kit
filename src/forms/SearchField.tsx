import { forwardRef, useRef, type InputHTMLAttributes, type KeyboardEvent } from 'react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { IconSearch, IconX } from '../icons';
import { Spinner } from '../primitives';
import { useControlProps } from './fieldContext';

export type SearchFieldVariant = 'filled' | 'outlined' | 'bordered';

export interface SearchFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'onChange' | 'onSubmit' | 'type' | 'size'
> {
  /** Accessible name (also the default placeholder). */
  label: string;
  /** Controlled text. */
  value?: string;
  /** Initial text when uncontrolled. */
  defaultValue?: string;
  /** Called with the new text on every change, and with an empty string when cleared. */
  onChange?: (value: string) => void;
  /** Called with the text on Enter. */
  onSubmit?: (value: string) => void;
  /** Called after the clear button or Escape emptied the field. */
  onClear?: () => void;
  /** `filled` is the board menu search (36px, panel fill), `outlined` the gallery search (44px, accent border), `bordered` a plain bordered one. */
  variant?: SearchFieldVariant;
  /** Shows a spinner in place of the clear button. */
  loading?: boolean;
  /** Label of the clear button. */
  clearLabel?: string;
  /** Classes for the wrapper. */
  className?: string;
  /** Classes for the input element itself. */
  inputClassName?: string;
}

/** Search box with a leading icon, a clear button, Enter to submit and Escape to clear. */
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  {
    label,
    value: valueProp,
    defaultValue = '',
    onChange,
    onSubmit,
    onClear,
    variant = 'filled',
    loading,
    clearLabel = 'Clear search',
    placeholder,
    className,
    inputClassName,
    onKeyDown,
    ...rest
  },
  ref,
) {
  const [value, setValue] = useControllable<string>({ value: valueProp, defaultValue, onChange });
  const c = useControlProps({
    id: rest.id,
    'aria-describedby': rest['aria-describedby'],
    'aria-invalid': rest['aria-invalid'],
    disabled: rest.disabled,
  });
  const own = useRef<HTMLInputElement | null>(null);
  const merged = useMergedRefs<HTMLInputElement>(ref, own);
  const clear = () => {
    setValue('');
    onClear?.();
    own.current?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Enter') onSubmit?.(value);
    else if (e.key === 'Escape' && value) {
      e.preventDefault();
      e.stopPropagation();
      clear();
    }
  };
  return (
    <div
      data-jk="search-field"
      data-variant={variant}
      data-disabled={c.disabled || undefined}
      aria-invalid={c['aria-invalid']}
      className={cx('jk-search', className)}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
          own.current?.focus();
        }
      }}
    >
      <IconSearch size={variant === 'outlined' ? 17 : 15} className="jk-search-icon" />
      <input
        ref={merged}
        type="text"
        role="searchbox"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        placeholder={placeholder ?? label}
        {...rest}
        id={c.id}
        aria-describedby={c['aria-describedby']}
        aria-invalid={c['aria-invalid']}
        disabled={c.disabled}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKey}
        className={cx('jk-search-input', inputClassName)}
      />
      {loading ? (
        <Spinner className="text-mute" />
      ) : value && !c.disabled ? (
        <button type="button" className="jk-search-clear" aria-label={clearLabel} onClick={clear}>
          <IconX size={14} />
        </button>
      ) : null}
    </div>
  );
});
