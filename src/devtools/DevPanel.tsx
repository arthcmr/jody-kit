import { useId, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Wrench } from 'lucide-react';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { Tabs } from '../primitives/Tabs';
import { CapabilityTable, type CapabilityTableProps } from './CapabilityTable';
import { JsonViewer, type JsonViewerProps } from './JsonViewer';
import { ProfileSwitcher, type ProfileSwitcherProps } from './ProfileSwitcher';

export interface DevPanelTab {
  /** Stable id. */
  id: string;
  /** Tab text. */
  label: string;
  /** Tab content. */
  content: ReactNode;
}

export interface DevPanelProps {
  /** State to inspect. Adds a State tab with a JSON viewer. */
  state?: unknown;
  /** Extra props for the JSON viewer (copy handler, depth, labels). */
  stateViewer?: Omit<JsonViewerProps, 'value'>;
  /** Capability matrix data. Adds a Capabilities tab. */
  capabilities?: CapabilityTableProps;
  /** Profile and setting switcher. Adds a Profile tab. */
  profile?: ProfileSwitcherProps;
  /** Your own tabs, placed after the built-in ones. */
  extraTabs?: ReadonlyArray<DevPanelTab>;
  /** Active tab id (controlled). */
  tab?: string;
  /** Called when the tab changes. */
  onTabChange?: (id: string) => void;
  /** Panel is open (controlled). Default open. */
  open?: boolean;
  /** Called when the header button collapses or opens the panel. */
  onOpenChange?: (open: boolean) => void;
  /** `docked` fills its parent; `floating` is a fixed card at the bottom right. Default `docked`. */
  placement?: 'docked' | 'floating';
  /** Panel heading. */
  title?: string;
  /** Extra classes on the root. */
  className?: string;
}

/**
 * Developer panel for the board and playground: a State tab (JSON viewer), a Capabilities tab (type by flag matrix) and a
 * Profile tab (profile and setting switcher), plus your own tabs. Everything arrives as props; nothing is stored or fetched.
 */
export function DevPanel({
  state,
  stateViewer,
  capabilities,
  profile,
  extraTabs = [],
  tab,
  onTabChange,
  open,
  onOpenChange,
  placement = 'docked',
  title = 'Dev tools',
  className,
}: DevPanelProps) {
  const uid = useId();
  const tabs: DevPanelTab[] = [
    ...(state !== undefined || !(capabilities || profile)
      ? [{ id: 'state', label: 'State', content: <JsonViewer label="State" {...stateViewer} value={state} /> }]
      : []),
    ...(capabilities
      ? [{ id: 'capabilities', label: 'Capabilities', content: <CapabilityTable {...capabilities} /> }]
      : []),
    ...(profile ? [{ id: 'profile', label: 'Profile', content: <ProfileSwitcher {...profile} /> }] : []),
    ...extraTabs,
  ];
  const [isOpen, setOpen] = useControllable<boolean>({ value: open, defaultValue: true, onChange: onOpenChange });
  const [active, setActive] = useControllable<string>({
    value: tab,
    defaultValue: tabs[0]?.id ?? '',
    onChange: onTabChange,
  });
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  const floating = placement === 'floating';
  const bodyId = `${uid}-body`;
  return (
    <aside
      data-jk="dev-panel"
      data-placement={placement}
      aria-label={title}
      className={cx(
        'flex min-h-0 flex-col overflow-hidden border border-line bg-paper text-ink',
        floating
          ? 'fixed bottom-3 right-3 z-[70] w-[440px] max-w-[calc(100vw-24px)] rounded-2xl shadow-pop'
          : 'h-full w-full rounded-xl',
        floating && isOpen && 'max-h-[min(640px,calc(100vh-24px))]',
        className,
      )}
    >
      <header className="flex h-10 shrink-0 items-center gap-2 border-b border-line px-3">
        <Wrench size={14} aria-hidden="true" className="text-ink-3" />
        <h2 className="m-0 flex-1 text-[13px] font-semibold">{title}</h2>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={bodyId}
          aria-label={isOpen ? `Collapse ${title}` : `Open ${title}`}
          onClick={() => setOpen(!isOpen)}
          className="tap focus-ring grid h-7 w-7 place-items-center rounded-md text-ink-2 hover:bg-paper-3"
        >
          {isOpen ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
        </button>
      </header>
      <div id={bodyId} hidden={!isOpen} className={cx('min-h-0 flex-1 flex-col', isOpen && 'flex')}>
        {tabs.length > 1 ? (
          <div className="shrink-0 px-3 pt-2.5">
            <Tabs
              size="sm"
              aria-label={`${title} sections`}
              idPrefix={`${uid}-tab`}
              panelId={() => `${uid}-panel`}
              tabs={tabs.map((t) => ({ value: t.id, label: t.label }))}
              value={current?.id ?? ''}
              onChange={setActive}
            />
          </div>
        ) : null}
        <div
          id={`${uid}-panel`}
          role={tabs.length > 1 ? 'tabpanel' : undefined}
          aria-labelledby={tabs.length > 1 && current ? `${uid}-tab-${current.id}` : undefined}
          className="min-h-0 flex-1 overflow-auto p-3"
        >
          {current?.content}
        </div>
      </div>
    </aside>
  );
}
