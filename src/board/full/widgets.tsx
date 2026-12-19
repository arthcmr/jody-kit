// The complete widget registry: every declaration the kit ships (notes, containers, media, data widgets, cards, the timer and music chips), with
// the cross-unit wiring an app would otherwise write itself. A `link` card inside a Links card draws as the set's tile.
import type { ComponentType } from 'react';
import type { AnyWidgetDef, WidgetRenderProps } from '../react/defs';
import { useBoardRuntime } from '../react/context';
import { containerItems } from '../../items/containers/widgets';
import { LinkMember, linkTileView } from '../../items/containers/LinkMember';
import type { LinkItem } from '../../items/containers/types';
import { noteItems } from '../../items/notes/widgets';
import { createMediaWidgets, type MediaWidgetContext } from '../../items/media/widgets';
import { cardWidgets } from '../../widgets/cards/widgets';
import { chipWidgets } from '../../widgets/chips/widgets';
import { createDataWidgets, type DataWidgetOptions } from '../../widgets/data/boardDefs';

export interface AllWidgetsOptions {
  /** Data widget options: clock, time zone, locale, row ids, host actions, renderers. */
  data?: DataWidgetOptions;
  /** Media options: lightbox, model renderer, player source, prompt and web props. Default `{ lightbox: true }`. */
  media?: MediaWidgetContext;
  /** Replace or add declarations by type (applied last). */
  extra?: readonly AnyWidgetDef[];
}

/**
 * A `link` item inside a Links card draws as the set's tile (LinkMember, in the set's view); on its own it draws as the
 * link card. Wraps the cards unit's `link` declaration.
 */
export function withLinkTiles(def: AnyWidgetDef): AnyWidgetDef {
  const Card = def.render as ComponentType<WidgetRenderProps>;
  function LinkRender(props: WidgetRenderProps) {
    const rt = useBoardRuntime();
    const parent = props.item.parent ? (rt.store.getItem(props.item.parent.id) ?? null) : null;
    const view = linkTileView(props.item, parent);
    if (view)
      return (
        <LinkMember
          item={props.item as LinkItem}
          api={props.api as unknown as WidgetRenderProps<LinkItem>['api']}
          parent={parent}
          view={view}
        />
      );
    return <Card {...props} />;
  }
  return { ...def, render: LinkRender };
}

/** Every kit declaration, wired. Make one per board when the options hold per-board state (row ids, handlers). */
export function createAllWidgets(opts: AllWidgetsOptions = {}): AnyWidgetDef[] {
  const media = createMediaWidgets(opts.media ?? { lightbox: true });
  const data = createDataWidgets(opts.data);
  const cards = cardWidgets.map((d) => (d.type === 'link' ? withLinkTiles(d) : d));
  const all: AnyWidgetDef[] = [
    ...(noteItems as unknown as AnyWidgetDef[]),
    ...(containerItems as unknown as AnyWidgetDef[]),
    ...(media as unknown as AnyWidgetDef[]),
    ...(data as unknown as AnyWidgetDef[]),
    ...(cards as unknown as AnyWidgetDef[]),
    ...(chipWidgets as unknown as AnyWidgetDef[]),
  ];
  if (!opts.extra?.length) return all;
  const byType = new Map(all.map((d) => [d.type, d]));
  for (const d of opts.extra) byType.set(d.type, d);
  return [...byType.values()];
}

/** The complete registry with default options (real clock, random row ids, no host actions). */
export const allWidgets: readonly AnyWidgetDef[] = createAllWidgets();
