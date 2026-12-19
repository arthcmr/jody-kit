import { forwardRef, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useMergedRefs } from '../internal/mergeRefs';
import { useControlProps } from './fieldContext';

export interface SecretFieldProps {
  /** Controlled text. */
  value?: string;
  /** Initial text when uncontrolled. */
  defaultValue?: string;
  /** Called with the new text on every change. */
  onChange?: (value: string) => void;
  /** Called with the pasted text (trimmed) right after a paste, for example to guess which provider a key belongs to. */
  onDetect?: (value: string) => void;
  /** Called with the text on Enter. */
  onSubmit?: (value: string) => void;
  /** Accessible name when there is no surrounding Field label. */
  label?: string;
  /** Placeholder text. */
  placeholder?: string;
  /** The browser's autocomplete hint (default `off`; the passphrase field uses `new-password`). */
  autoComplete?: string;
  /** Hide the text again when the field loses focus. */
  hideOnBlur?: boolean;
  /** Focus on mount. */
  autoFocus?: boolean;
  /** Disables the field. */
  disabled?: boolean;
  /** Marks the field invalid. */
  'aria-invalid'?: boolean;
  /** Id of the input. */
  id?: string;
  /** Form field name. */
  name?: string;
  /** Visible strings. */
  labels?: { show?: string; hide?: string };
  /** Classes for the wrapper. */
  className?: string;
}

/**
 * Masked text field for API keys and similar secrets, with a show and hide button. It never logs or stores the value, turns
 * off autocomplete, spell checking and capitalization, and reports pastes through `onDetect`.
 */
export const SecretField = forwardRef<HTMLInputElement, SecretFieldProps>(function SecretField(
  {
    value: valueProp,
    defaultValue = '',
    onChange,
    onDetect,
    onSubmit,
    label,
    placeholder,
    autoComplete = 'off',
    hideOnBlur,
    autoFocus,
    disabled: disabledProp,
    name,
    labels,
    className,
    ...rest
  },
  ref,
) {
  const c = useControlProps({ id: rest.id, 'aria-invalid': rest['aria-invalid'], disabled: disabledProp });
  const [value, setValue] = useControllable<string>({ value: valueProp, defaultValue, onChange });
  const [shown, setShown] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);
  const merged = useMergedRefs<HTMLInputElement>(ref, input);
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData?.getData('text')?.trim();
    if (text && onDetect) queueMicrotask(() => onDetect(text));
  };
  return (
    <div data-jk="secret-field" className={cx('relative', className)}>
      <input
        ref={merged}
        id={c.id}
        name={name}
        type={shown ? 'text' : 'password'}
        autoComplete={autoComplete}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        data-1p-ignore=""
        data-lpignore="true"
        aria-label={label}
        aria-describedby={c['aria-describedby']}
        aria-invalid={c['aria-invalid']}
        required={c.required}
        disabled={c.disabled}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onPaste={onPaste}
        onBlur={() => hideOnBlur && setShown(false)}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => e.key === 'Enter' && onSubmit?.(value)}
        className={cx('jk-input ui-input h-9 w-full pr-10 touch:h-10', shown && 'font-mono text-[13px]')}
      />
      <button
        type="button"
        disabled={c.disabled}
        aria-label={shown ? (labels?.hide ?? 'Hide') : (labels?.show ?? 'Show')}
        aria-pressed={shown}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setShown((s) => !s);
          input.current?.focus();
        }}
        className="focus-ring absolute right-1 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-ink-3 hover:bg-panel2 hover:text-ink disabled:opacity-40 touch:h-9 touch:w-9"
      >
        {shown ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
});
