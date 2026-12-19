import type { ReactNode } from 'react';
import { cx } from '../internal/cx';
import { Button } from '../primitives/Button';
import { Segmented } from '../primitives/Segmented';
import { Select } from '../primitives/Select';
import { Toggle } from '../primitives/Toggle';
import { Input } from '../primitives/Input';

export interface ProfileOption {
  /** Stable id (`unified`, `parity`). */
  id: string;
  /** Short name on the switch. */
  label: string;
  /** One line under the switch when this profile is active. */
  description?: string;
}

/** One setting the panel can change. */
export type SettingDef =
  | { id: string; type: 'toggle'; label: string; hint?: string; value: boolean }
  | {
      id: string;
      type: 'number';
      label: string;
      hint?: string;
      value: number;
      min?: number;
      max?: number;
      step?: number;
    }
  | {
      id: string;
      type: 'select';
      label: string;
      hint?: string;
      value: string;
      options: ReadonlyArray<{ value: string; label: string }>;
    };

export type SettingValue = boolean | number | string;

export interface ProfileSwitcherProps {
  /** The profiles to switch between. */
  profiles: ReadonlyArray<ProfileOption>;
  /** The active profile id. */
  profile: string;
  /** Called with the new profile id. */
  onProfileChange: (id: string) => void;
  /** Settings below the switch (capability switches, tuning values). */
  settings?: ReadonlyArray<SettingDef>;
  /** Called with the setting id and its new value. */
  onSettingChange?: (id: string, value: SettingValue) => void;
  /** Shows a reset button. */
  onReset?: () => void;
  /** Heading of the settings list. */
  settingsTitle?: ReactNode;
  /** Visible strings. */
  labels?: { profile?: string; reset?: string };
  /** Extra classes on the root. */
  className?: string;
}

/** Switch between capability profiles and flip the settings that sit on top of them. Controlled: nothing is stored here. */
export function ProfileSwitcher({
  profiles,
  profile,
  onProfileChange,
  settings = [],
  onSettingChange,
  onReset,
  settingsTitle = 'Settings',
  labels,
  className,
}: ProfileSwitcherProps) {
  const active = profiles.find((p) => p.id === profile);
  return (
    <div data-jk="profile-switcher" className={cx('flex flex-col gap-3 text-ink', className)}>
      <div>
        <div className="mb-1.5 text-[11.5px] font-semibold text-ink-3">{labels?.profile ?? 'Profile'}</div>
        <Segmented
          size="sm"
          aria-label={labels?.profile ?? 'Profile'}
          options={profiles.map((p) => ({ value: p.id, label: p.label }))}
          value={profile}
          onChange={onProfileChange}
        />
        {active?.description ? (
          <p className="m-0 mt-1.5 text-[12px] leading-snug text-ink-3">{active.description}</p>
        ) : null}
      </div>
      {settings.length ? (
        <section aria-label={typeof settingsTitle === 'string' ? settingsTitle : 'Settings'}>
          <div className="mb-1 text-[11.5px] font-semibold text-ink-3">{settingsTitle}</div>
          <ul className="m-0 list-none p-0">
            {settings.map((s) => (
              <li
                key={s.id}
                className="flex min-h-[40px] items-center gap-3 border-b border-line-2 py-1.5 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-medium">{s.label}</div>
                  {s.hint ? <div className="text-[11.5px] leading-snug text-ink-3">{s.hint}</div> : null}
                </div>
                {s.type === 'toggle' ? (
                  <Toggle size="sm" label={s.label} checked={s.value} onChange={(v) => onSettingChange?.(s.id, v)} />
                ) : null}
                {s.type === 'number' ? (
                  <Input
                    type="number"
                    aria-label={s.label}
                    className="w-20"
                    value={s.value}
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (e.target.value !== '' && Number.isFinite(n)) onSettingChange?.(s.id, n);
                    }}
                  />
                ) : null}
                {s.type === 'select' ? (
                  <Select
                    aria-label={s.label}
                    className="w-32"
                    value={s.value}
                    onChange={(e) => onSettingChange?.(s.id, e.target.value)}
                  >
                    {s.options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {onReset ? (
        <div>
          <Button size="sm" onClick={onReset}>
            {labels?.reset ?? 'Reset to defaults'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
