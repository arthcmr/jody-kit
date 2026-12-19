import { forwardRef, useRef, useState } from 'react';
import { cx } from '../internal/cx';
import { useControlProps } from './fieldContext';
import { formatDuration, MAX_DURATION, parseDuration } from './duration';
import { SegmentClock } from './SegmentClock';

export interface DurationFieldProps {
  /** Length in seconds. */
  value: number;
  /** Called with the new length in seconds once a valid duration is committed. */
  onChange: (seconds: number) => void;
  /** Longest accepted length in seconds (default 99:59). */
  max?: number;
  /** `md` the big timer clock, `sm` a compact one. */
  size?: 'sm' | 'md';
  /** Accessible name of the field. */
  label?: string;
  /** Disables editing. */
  disabled?: boolean;
  /** Id of the clock button. */
  id?: string;
  /** Classes for the wrapper. */
  className?: string;
  /** Visible strings. */
  labels?: {
    /** Title of the clock button. */
    edit?: string;
    /** Hint under the field while typing. */
    hint?: string;
    /** Hint after text that is not a duration. */
    invalid?: string;
    /** Accessible name of the text field. */
    input?: string;
  };
}

/**
 * Editable seven-segment clock (focus/TimerPanel.jsx `SetClock`). Click or press Enter on the clock, type a length such as
 * 45, 45:30 or 1h30, then Enter or click away to set it. Escape keeps the old value. Invalid text shakes and shows a hint.
 */
export const DurationField = forwardRef<HTMLButtonElement, DurationFieldProps>(function DurationField(
  { value, onChange, max = MAX_DURATION, size = 'md', label, disabled: disabledProp, className, labels, ...rest },
  ref,
) {
  const L = {
    edit: 'Click to type how long: 45, 45:30, 1h30',
    hint: 'Type minutes, or 45:30 or 1h30, then Enter',
    invalid: 'Try 45, 45:30 or 1h30',
    input: 'How long',
    ...labels,
  };
  const c = useControlProps({ id: rest.id, disabled: disabledProp });
  const [edit, setEdit] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const back = useRef<HTMLButtonElement | null>(null);
  const done = (commit: boolean, refocus = false) => {
    if (commit && edit !== null) {
      const sec = parseDuration(edit, max);
      if (!sec) {
        setBad(true);
        return;
      }
      if (sec !== value) onChange(sec);
    }
    setBad(false);
    setEdit(null);
    if (refocus) requestAnimationFrame(() => back.current?.focus());
  };
  if (edit === null) {
    return (
      <div data-jk="duration-field" className={className}>
        <button
          ref={(el) => {
            back.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
          }}
          id={c.id}
          type="button"
          data-size={size}
          disabled={c.disabled}
          className="jk-duration"
          onClick={() => {
            setEdit(formatDuration(value));
            setBad(false);
          }}
          title={L.edit}
          aria-label={
            label ? `${label} ${formatDuration(value)}. ${L.edit}` : `Timer ${formatDuration(value)}. ${L.edit}`
          }
          aria-describedby={c['aria-describedby']}
        >
          <SegmentClock seconds={value} size={size} role="presentation" aria-label={undefined} />
        </button>
      </div>
    );
  }
  return (
    <div data-jk="duration-field" className={className}>
      <div className={cx('jk-duration-edit', bad && 'anim-shake')} data-bad={bad || undefined} data-size={size}>
        <input
          autoFocus
          value={edit}
          onChange={(e) => {
            setEdit(e.target.value);
            setBad(false);
          }}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => done(true)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') done(true, true);
            if (e.key === 'Escape') done(false, true);
          }}
          aria-label={label ?? L.input}
          aria-invalid={bad || undefined}
          aria-describedby={`${c.id ?? 'jk-dur'}-hint`}
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          className="jk-duration-input"
        />
        <p id={`${c.id ?? 'jk-dur'}-hint`} className="jk-duration-hint" role={bad ? 'alert' : undefined}>
          {bad ? L.invalid : L.hint}
        </p>
      </div>
    </div>
  );
});
