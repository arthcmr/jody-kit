import type { ReactNode } from 'react';
import { Button } from '../primitives/Button';
import { Input } from '../primitives/Input';
import { Select } from '../primitives/Select';
import { Toggle } from '../primitives/Toggle';
import { cx } from '../internal/cx';

/** A ready-made control for the right side of a row. */
export type SettingsControl =
  | {
      type: 'toggle';
      /** Current state. */
      checked: boolean;
      /** Called with the next state. */
      onChange: (next: boolean) => void;
      /** Accessible name. Defaults to the row label when that is a string. */
      label?: string;
      /** Disables the switch. */
      disabled?: boolean;
    }
  | {
      type: 'select';
      /** Current option value. */
      value: string;
      /** Called with the chosen value. */
      onChange: (next: string) => void;
      /** The choices. */
      options: ReadonlyArray<{ value: string; label: string }>;
      /** Accessible name. Defaults to the row label when that is a string. */
      label?: string;
      /** Disables the select. */
      disabled?: boolean;
    }
  | {
      type: 'input';
      /** Current text. */
      value: string;
      /** Called with the new text. */
      onChange: (next: string) => void;
      /** Native input type (`text`, `number`, `time`, `password`). */
      inputType?: string;
      /** Tailwind width class, for example `w-24`. Defaults to `w-28`. */
      width?: string;
      /** Placeholder text. */
      placeholder?: string;
      /** Accessible name. Defaults to the row label when that is a string. */
      label?: string;
      /** Disables the input. */
      disabled?: boolean;
      /** Native `min`, `max` and `step` for number inputs. */
      min?: number;
      max?: number;
      step?: number;
    }
  | {
      type: 'button';
      /** Button text. */
      label: string;
      /** Click handler. */
      onClick: () => void;
      /** Button look. Defaults to `secondary`. */
      variant?: 'secondary' | 'primary' | 'danger';
      /** Disables the button. */
      disabled?: boolean;
    };

export interface SettingsRowProps {
  /** Main text (13.5px, medium). */
  label: ReactNode;
  /** Smaller text under the label. */
  hint?: ReactNode;
  /** A ready-made control on the right. Use `children` for anything custom. */
  control?: SettingsControl;
  /** Custom content on the right (buttons, several inputs). */
  children?: ReactNode;
  /** Vertical alignment of the two sides. Defaults to `center`. */
  align?: 'center' | 'start';
  /** Extra classes on the row. */
  className?: string;
}

function Control({ control, name }: { control: SettingsControl; name?: string }) {
  switch (control.type) {
    case 'toggle':
      return (
        <Toggle
          label={control.label ?? name ?? 'Setting'}
          checked={control.checked}
          onChange={control.onChange}
          disabled={control.disabled}
        />
      );
    case 'select':
      return (
        <Select
          aria-label={control.label ?? name}
          value={control.value}
          disabled={control.disabled}
          onChange={(e) => control.onChange(e.target.value)}
        >
          {control.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      );
    case 'input':
      return (
        <Input
          type={control.inputType ?? 'text'}
          aria-label={control.label ?? name}
          className={control.width ?? 'w-28'}
          value={control.value}
          placeholder={control.placeholder}
          disabled={control.disabled}
          min={control.min}
          max={control.max}
          step={control.step}
          onChange={(e) => control.onChange(e.target.value)}
        />
      );
    case 'button':
      return (
        <Button variant={control.variant ?? 'secondary'} disabled={control.disabled} onClick={control.onClick}>
          {control.label}
        </Button>
      );
  }
}

/** One labelled line: text on the left, a control on the right (jody-app settings `Row`). Wraps on phones. */
export function SettingsRow({ label, hint, control, children, align = 'center', className }: SettingsRowProps) {
  const name = typeof label === 'string' ? label : undefined;
  return (
    <div
      data-jk="settings-row"
      className={cx(
        'flex min-h-[52px] gap-4 border-b border-line-2 py-3 last:border-0 max-sm:flex-wrap',
        align === 'start' ? 'items-start' : 'items-center',
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium text-ink">{label}</div>
        {hint ? <div className="mt-0.5 text-[12.5px] leading-snug text-ink-3">{hint}</div> : null}
      </div>
      {control || children ? (
        <div data-jk-part="control" className="flex shrink-0 items-center gap-2">
          {control ? <Control control={control} name={name} /> : null}
          {children}
        </div>
      ) : null}
    </div>
  );
}
