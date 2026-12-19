import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { useLayerEscape, useOverlayLayer } from '../overlays/stack';
import { Select } from '../primitives/Select';

export interface SettingsTab {
  /** Stable id, passed to `onTabChange`. */
  id: string;
  /** Text in the side list and the heading. */
  label: string;
  /** The page for this tab. Only the active tab is mounted. */
  content: ReactNode;
}

export interface SettingsPageLabels {
  /** Heading above the side list. */
  title?: string;
  /** Accessible name of the phone section picker and the side list. */
  section?: string;
  /** Accessible name of the close button. */
  close?: string;
}

export interface SettingsPageProps {
  /** The tabs, in order. */
  tabs: ReadonlyArray<SettingsTab>;
  /** Active tab id (controlled). */
  tab?: string;
  /** Initial tab id when uncontrolled. Defaults to the first tab. */
  defaultTab?: string;
  /** Called when the person picks another tab. */
  onTabChange?: (id: string) => void;
  /** Shows a close button and, in `sheet` mode, closes on Escape. */
  onClose?: () => void;
  /** `sheet` covers the screen (the app look, z 80); `page` fills its parent. Defaults to `page`. */
  variant?: 'sheet' | 'page';
  /** Visible strings. */
  labels?: SettingsPageLabels;
  /** Extra classes on the root. */
  className?: string;
}

/**
 * Settings shell (jody-app `Settings.jsx`): a 220px side list with a 720px content column; on phones the list becomes a
 * section picker. Tab content is supplied by the app (see `SettingsSection` and `SettingsRow`).
 */
export function SettingsPage({
  tabs,
  tab,
  defaultTab,
  onTabChange,
  onClose,
  variant = 'page',
  labels,
  className,
}: SettingsPageProps) {
  const title = labels?.title ?? 'Settings';
  const sectionLabel = labels?.section ?? 'Section';
  const first = tabs[0]?.id ?? '';
  const [active, setActive] = useControllable<string>({
    value: tab,
    defaultValue: defaultTab ?? first,
    onChange: onTabChange,
  });
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  const sheet = variant === 'sheet';
  // As a sheet it sits at z 80 and lifts the dialogs it opens to 90 and up, like the app.
  const layer = useOverlayLayer(sheet, undefined, { floor: 80 });
  useLayerEscape(layer, sheet && !!onClose, () => onClose?.());
  useEffect(() => {
    if (tab === undefined && !tabs.some((t) => t.id === active) && first) setActive(first);
  }, [tab, tabs, active, first, setActive]);
  return (
    <div
      data-jk="settings-page"
      data-variant={variant}
      role={sheet ? 'dialog' : undefined}
      aria-modal={sheet ? true : undefined}
      aria-label={sheet ? title : undefined}
      style={sheet ? { zIndex: layer.zIndex } : undefined}
      className={cx(
        'anim-fade-in flex bg-paper-2/95 backdrop-blur-sm',
        sheet ? 'fixed inset-0' : 'h-full min-h-0 w-full',
        className,
      )}
    >
      <nav aria-label={sectionLabel} className="w-[220px] shrink-0 border-r border-line px-3 py-6 max-sm:hidden">
        <div className="mb-4 px-3 font-sans text-[18px] font-semibold tracking-[-0.02em] text-ink">{title}</div>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={t.id === current?.id ? 'page' : undefined}
            onClick={() => setActive(t.id)}
            className={cx(
              'focus-ring block w-full rounded-lg px-3 py-1.5 text-left text-[13.5px]',
              t.id === current?.id ? 'bg-paper-3 font-medium text-ink' : 'text-ink-2 hover:bg-paper-3/60',
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <main className="min-w-0 flex-1 overflow-y-auto px-10 py-8 max-sm:px-4">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="sm:hidden">
            <Select aria-label={sectionLabel} value={current?.id ?? ''} onChange={(e) => setActive(e.target.value)}>
              {tabs.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
          <h2 className="text-[20px] font-semibold text-ink max-sm:hidden">{current?.label}</h2>
          {onClose ? (
            <button
              type="button"
              aria-label={labels?.close ?? 'Close settings'}
              onClick={onClose}
              className="tap focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink hover:bg-paper-3"
            >
              <X size={18} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div data-jk-part="content" className="max-w-[720px]">
          {current?.content}
        </div>
      </main>
    </div>
  );
}
