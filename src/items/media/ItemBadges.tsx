import type { ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { IconShy } from '../../icons';

/** The shy glyph: a little face peeking over a wall. */
export const ShyIcon = IconShy;

/** `hide` is the current wording and an eye; `shy` the older face glyph. */
export type HideMode = 'hide' | 'shy';

/** The icon of the hide switch: an eye with a slash in `hide` mode, the shy face in `shy` mode. */
export function HideIcon({ size = 15, mode = 'hide' }: { size?: number; mode?: HideMode }) {
  return mode === 'hide' ? <EyeOff size={size} /> : <IconShy size={size} />;
}

/** Label of the hide switch for the item's state (ItemChrome.jsx `hideLabel`). */
export const hideLabel = (shy: boolean, mode: HideMode = 'hide'): string =>
  mode === 'hide' ? (shy ? 'Unhide' : 'Hide') : shy ? 'Not shy' : 'Make shy';

/** Visible strings, with English defaults. */
export interface ItemBadgesLabels {
  /** Name of the keep-visible badge (default `Stop keeping visible`). */
  unpin?: string;
  /** Hover title of the keep-visible badge (default `Let it fade with the rest`). */
  unpinHint?: string;
}

export interface ItemBadgesProps {
  /** The item is hidden (shy). Shows the hide badge. */
  shy?: boolean;
  /** The item is kept visible in Focus mode. Shows the eye badge when `focusMode` is on. */
  pinned?: boolean;
  /** Focus mode is on. */
  focusMode?: boolean;
  /** Wording and glyph of the hide badge (default `hide`). */
  hideMode?: HideMode;
  /** Click on the hide badge: turn it off. */
  onToggleShy?: () => void;
  /** Click on the eye badge: stop keeping visible. */
  onTogglePinned?: () => void;
  /** Visible strings. */
  labels?: ItemBadgesLabels;
  /** Extra content after the badges. */
  children?: ReactNode;
}

/** Round ink badges at a card's top left that say it is hidden or kept visible; a click turns the state off. Renders nothing when neither applies. */
export function ItemBadges({
  shy,
  pinned,
  focusMode,
  hideMode = 'hide',
  onToggleShy,
  onTogglePinned,
  labels,
  children,
}: ItemBadgesProps) {
  const showPin = !!(focusMode && pinned);
  if (!shy && !showPin) return null;
  const L = { unpin: 'Stop keeping visible', unpinHint: 'Let it fade with the rest', ...labels };
  const shyName = hideMode === 'hide' ? hideLabel(true, hideMode) : 'Unmark shy';
  return (
    <div
      data-jk="item-badges"
      data-nodrag
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute -left-3 -top-3.5 z-20 flex gap-1"
    >
      {showPin && (
        <button
          type="button"
          onClick={onTogglePinned}
          className="jk-badge-ink focus-ring"
          title={L.unpinHint}
          aria-label={L.unpin}
          aria-pressed
        >
          <Eye size={14} />
        </button>
      )}
      {shy && (
        <button
          type="button"
          onClick={onToggleShy}
          className="jk-badge-ink focus-ring"
          title={hideMode === 'hide' ? shyName : 'No longer shy'}
          aria-label={shyName}
          aria-pressed
        >
          <HideIcon size={14} mode={hideMode} />
        </button>
      )}
      {children}
    </div>
  );
}
