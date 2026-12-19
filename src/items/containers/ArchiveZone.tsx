import type { DropPreview } from '../../board/core/types';
import type { WidgetRenderProps } from '../../board/react/defs';
import { IconArchive } from '../../icons/board';
import { cx } from '../../internal/cx';
import { useDropPreview } from './context';
import { ON_TINT, ZONE_BG } from './tones';
import type { ArchiveItem } from './types';

export interface ArchiveLabels {
  title: string;
  moveHint: string;
  count: (n: number) => string;
  empty: string;
  dropIn: string;
}

export const ARCHIVE_LABELS: ArchiveLabels = {
  title: 'Archive',
  moveHint: 'Drag to move it, with what is in it',
  count: (n) => `${n} put away`,
  empty: 'Drag things here to put them away',
  dropIn: 'Drop to put it away',
};

export interface ArchiveZoneProps extends WidgetRenderProps<ArchiveItem> {
  /** Drop preview. Default: read from ContainerViewProvider. */
  drop?: DropPreview | null;
  labels?: Partial<ArchiveLabels>;
  className?: string;
}

/**
 * The Archive (items/ArchiveZone.jsx, D-34): a dashed shelf for things you are done with. What is in it is its
 * children, lined up by the core archive layout, faded. New in the kit: the drag-over highlight.
 */
export function ArchiveZone({ item, api, drop, labels: lp, className }: ArchiveZoneProps) {
  const L = { ...ARCHIVE_LABELS, ...lp };
  const pv = useDropPreview(item.id, drop);
  const n = api.children.length;
  return (
    <div
      data-jk="archive"
      data-card="zone-flat"
      data-hot={pv ? '' : undefined}
      role="group"
      aria-label={item.data.title || L.title}
      className={cx(
        'jk-archive absolute inset-0 rounded-[28px] border-2 border-dashed transition-[background-color,border-color] duration-150 motion-reduce:transition-none',
        pv ? 'border-[color:var(--acc)]' : 'border-[color:var(--pline)]',
        className,
      )}
      style={{ background: pv ? `color-mix(in srgb, var(--acc) 6%, ${ZONE_BG})` : ZONE_BG }}
    >
      <div
        data-jk-part="head"
        className="pointer-events-auto flex h-[48px] cursor-grab items-center gap-2 px-6 text-[15px] font-semibold text-ink-2 active:cursor-grabbing"
        title={L.moveHint}
      >
        <IconArchive size={18} />
        {item.data.title || L.title}
        <span data-jk-part="count" className="text-[13px] font-medium text-[color:var(--mute)]">
          {n ? L.count(n) : L.empty}
        </span>
      </div>
      {pv && (
        <span
          data-jk-part="drop-pill"
          className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[color:var(--acc)] px-2.5 py-1 text-[12px] font-semibold shadow-card"
          style={{ color: ON_TINT }}
        >
          {pv.label ?? L.dropIn}
        </span>
      )}
    </div>
  );
}
