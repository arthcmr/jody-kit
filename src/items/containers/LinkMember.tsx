import type { Item } from '../../board/core/types';
import type { WidgetRenderProps } from '../../board/react/defs';
import { VIEW_H, VIEW_W, viewOf, type LinkView } from '../../board/core/layout/flow';
import { LinkTile, type LinkTileProps } from './LinkTile';
import type { LinkItem } from './types';

const VIEWS: LinkView[] = ['gallery', 'summary', 'compact'];

/**
 * The view a `link` item shows as a member of a Links card, or null when it is not in one. Pass the parent item when
 * the caller has it; without it the view is read from the item's size (members always take their view's size:
 * 300x330, 300x124, 260x46).
 */
export function linkTileView(item: Item, parent?: Item | null): LinkView | null {
  if (!item.parent) return null;
  if (parent) return parent.id === item.parent.id && parent.type === 'linkset' ? viewOf(parent) : null;
  return VIEWS.find((v) => item.w === VIEW_W[v] && item.h === VIEW_H[v]) ?? null;
}

export interface LinkMemberProps
  extends WidgetRenderProps<LinkItem>, Pick<LinkTileProps, 'onShowPreview' | 'services' | 'labels'> {
  /** The Links card it belongs to, when known. */
  parent?: Item | null;
  /** Forces a view. Default: `linkTileView`. */
  view?: LinkView;
}

/**
 * A `link` item's content inside a Links card: the tile in the set's view, writing through `api.update`.
 * The cards unit's `link` widget delegates here: `const v = linkTileView(item, parent); if (v) return <LinkMember item={item} api={api} view={v} />`.
 */
export function LinkMember({ item, api, parent, view, ...rest }: LinkMemberProps) {
  const v = view ?? linkTileView(item, parent) ?? 'gallery';
  return <LinkTile item={item} view={v} onChange={(d) => api.update(d)} {...rest} />;
}
