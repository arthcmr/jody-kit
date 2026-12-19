import { useId, type ReactNode } from 'react';
import { cx } from '../internal/cx';

export interface SettingsSectionProps {
  /** Heading (15px, semibold). Leave out for a section that is only rows. */
  title?: ReactNode;
  /** Short explanation under the heading. */
  hint?: ReactNode;
  /** Rows, notices and other content. */
  children?: ReactNode;
  /** Extra classes on the section. */
  className?: string;
}

/** A titled group inside a settings page (jody-app settings `Section`): heading, hint, then rows. */
export function SettingsSection({ title, hint, children, className }: SettingsSectionProps) {
  const id = useId();
  return (
    <section data-jk="settings-section" aria-labelledby={title ? id : undefined} className={cx('mb-8', className)}>
      {title ? (
        <h3 id={id} className="mb-1 text-[15px] font-semibold text-ink">
          {title}
        </h3>
      ) : null}
      {hint ? (
        <p data-jk-part="hint" className="mb-3 max-w-[560px] text-[13px] leading-relaxed text-ink-3">
          {hint}
        </p>
      ) : null}
      {children}
    </section>
  );
}
