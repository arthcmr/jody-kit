import { forwardRef, useEffect, useMemo } from 'react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useStableId } from '../internal/id';
import { useEvent } from '../internal/useEvent';
import { Progress } from '../primitives';
import { useControlProps } from './fieldContext';
import { scorePassphrase, type PassphraseStrength } from './passphrase';
import { SecretField } from './SecretField';

export interface PassphraseFieldProps {
  /** Controlled text. */
  value?: string;
  /** Initial text when uncontrolled. */
  defaultValue?: string;
  /** Called with the new text. */
  onChange?: (value: string) => void;
  /** Called with the text on Enter. */
  onSubmit?: (value: string) => void;
  /** Pure scoring function. Default: {@link scorePassphrase}. */
  strength?: (value: string) => PassphraseStrength;
  /** Called with the strength whenever the text changes, so the form can enable its button when `ok`. */
  onStrength?: (strength: PassphraseStrength) => void;
  /** `new` shows the strength bar; `unlock` is a plain masked field. */
  mode?: 'new' | 'unlock';
  /** Accessible name when there is no surrounding Field label. */
  label?: string;
  /** Placeholder text. */
  placeholder?: string;
  /** Focus on mount. */
  autoFocus?: boolean;
  /** Disables the field. */
  disabled?: boolean;
  /** Marks the field invalid. */
  'aria-invalid'?: boolean;
  /** Id of the input. */
  id?: string;
  /** Visible strings. */
  labels?: { show?: string; hide?: string; strength?: string };
  /** Classes for the wrapper. */
  className?: string;
}

/** Masked passphrase field with a strength bar and one line of advice (org/OrgPanel.jsx `PassphraseForm`). */
export const PassphraseField = forwardRef<HTMLInputElement, PassphraseFieldProps>(function PassphraseField(
  {
    value: valueProp,
    defaultValue = '',
    onChange,
    onSubmit,
    strength = scorePassphrase,
    onStrength,
    mode = 'new',
    labels,
    className,
    id,
    ...rest
  },
  ref,
) {
  const [value, setValue] = useControllable<string>({ value: valueProp, defaultValue, onChange });
  const c = useControlProps({ id });
  const hintId = useStableId(undefined, 'jk-pp');
  const s = useMemo(() => strength(value), [strength, value]);
  const report = useEvent(onStrength);
  useEffect(() => {
    report?.(s);
  }, [s, report]);
  const isNew = mode === 'new';
  return (
    <div data-jk="passphrase-field" className={cx('flex flex-col gap-2', className)}>
      <SecretField
        ref={ref}
        {...rest}
        id={c.id}
        labels={labels}
        autoComplete={isNew ? 'new-password' : 'current-password'}
        value={value}
        onChange={setValue}
        onSubmit={onSubmit}
        aria-invalid={rest['aria-invalid'] ?? (c['aria-invalid'] ? true : undefined)}
        disabled={rest.disabled ?? c.disabled}
        label={rest.label}
      />
      {isNew && (
        <>
          <Progress
            value={s.score * 25}
            tone={s.ok ? 'ok' : 'warn'}
            size="sm"
            label={labels?.strength ?? 'Passphrase strength'}
          />
          <p id={hintId} className="m-0 min-h-[18px] text-[12px] text-ink-3" aria-live="polite">
            {s.hint}
          </p>
        </>
      )}
    </div>
  );
});
