import type { ReactNode } from 'react';
import { cx } from '../internal/cx';
import { Segmented } from '../primitives';

export interface ModeOption<V extends string = string> {
  /** Value passed to `onChange`. */
  value: V;
  /** Text of the tab. */
  label: string;
  /** Icon before the text. */
  icon?: ReactNode;
}

export interface ModeSwitchProps<V extends string = string> {
  /** The modes, in order (Planning, Focus, Design). */
  modes: ReadonlyArray<ModeOption<V>>;
  /** Current mode. */
  value: V;
  /** Called with the picked mode. */
  onChange: (value: V) => void;
  /** Quiet line under the switch (the Focus mode shows one). */
  hint?: ReactNode;
  /** Accessible name of the switch. */
  label?: string;
  /** Classes for the wrapper. */
  className?: string;
}

/** The mode switch at the top centre: a pill with one tab per mode and an optional hint line under it. */
export function ModeSwitch<V extends string = string>({
  modes,
  value,
  onChange,
  hint,
  label = 'Mode',
  className,
}: ModeSwitchProps<V>) {
  return (
    <div data-jk="mode-switch" className={cx('pointer-events-auto flex flex-col items-center gap-1.5', className)}>
      <Segmented<V>
        aria-label={label}
        value={value}
        onChange={onChange}
        variant="ink"
        options={modes.map((m) => ({ value: m.value, label: m.label, icon: m.icon }))}
      />
      {hint != null && hint !== false && (
        <p data-jk-part="hint" className="m-0 rounded-md bg-canvas/80 px-2 text-[13.5px] text-mute">
          {hint}
        </p>
      )}
    </div>
  );
}
