// The complete widget registry: every declaration the kit ships by default (notes, containers, media, data widgets, cards,
// the timer and music chips), with the cross-unit wiring an app would otherwise write itself. A `link` card inside a
// Links card draws as the set's tile. Opt-in units (the executive cards, jody-kit/exec) join through `extra`.
import type { ComponentType } from 'react';
import type { Capabilities, DropTarget, Item } from '../core/types';
import { calendarDropTarget } from '../core/layout/calendar';
import type { AnyWidgetDef, WidgetRenderProps } from '../react/defs';
import { useBoardRuntime, useSelected } from '../react/context';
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
  /**
   * Replace or add declarations by type (applied last). Opt-in units go here: the executive cards are not in the
   * default registry (JK-70), so a host that shows them passes `execWidgets` from jody-kit/exec.
   */
  extra?: readonly AnyWidgetDef[];
  /** Today as 'YYYY-MM-DD', read when a note is dropped on a calendar (the day it lands on). Default: the host clock. */
  today?: () => string;
}

/** The notes whose calendar reference (`data.cal.id`) points at calendar `id`, on the board or waiting off it. */
export function calendarNotes(items: Iterable<Item>, id: string): Item[] {
  const out: Item[] = [];
  for (const o of items) if ((o.data as { cal?: { id?: unknown } } | undefined)?.cal?.id === id) out.push(o);
  return out;
}

const sameItems = (a: readonly Item[], b: readonly Item[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** A drop target that asks `make()` for the real one each time (the calendar's today changes while the board runs). */
const lazyDrop = (make: () => DropTarget): DropTarget => ({
  accepts: (d, ctx) => make().accepts(d, ctx),
  over: (d, at, ctx) => make().over?.(d, at, ctx) ?? null,
  drop: (d, at, ctx) => make().drop(d, at, ctx),
  out: (it, ctx) => make().out?.(it, ctx) ?? [],
});

/**
 * D-118: the calendar on a board. Its `notes` are every item whose calendar reference points at it, so the Year view's
 * dots and counts include the notes waiting off the board; dropping a note picks its day from `today()`.
 */
export function withCalendarNotes(def: AnyWidgetDef, today?: () => string): AnyWidgetDef {
  const Cal = def.render as ComponentType<WidgetRenderProps & { notes?: Item[] }>;
  function CalendarRender(props: WidgetRenderProps) {
    const rt = useBoardRuntime();
    const id = props.item.id;
    const notes = useSelected(
      rt.store.subscribe,
      () =>
        calendarNotes(
          rt.store.getOrder().flatMap((k) => {
            const o = rt.store.getItem(k);
            return o ? [o] : [];
          }),
          id,
        ),
      sameItems,
    );
    return <Cal {...props} notes={notes} />;
  }
  if (!today) return { ...def, render: CalendarRender };
  const drop = lazyDrop(() => calendarDropTarget(today()));
  const withDrop = (c: AnyWidgetDef['caps']): AnyWidgetDef['caps'] =>
    typeof c === 'function'
      ? (it: Item) => ({ ...(c as (it: Item) => Capabilities)(it), drop })
      : c
        ? { ...c, drop }
        : c;
  return {
    ...def,
    render: CalendarRender,
    caps: withDrop(def.caps),
    ...(def.parityCaps ? { parityCaps: withDrop(def.parityCaps) } : {}),
  } as AnyWidgetDef;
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

/** A player that sits in the Archive (`data.archived`, written by the archive's drop): its playback stops. */
export const archivedPlayer = (item: Item): boolean => !!(item.data as { archived?: unknown } | undefined)?.archived;

/** Every kit declaration, wired. Make one per board when the options hold per-board state (row ids, handlers). */
export function createAllWidgets(opts: AllWidgetsOptions = {}): AnyWidgetDef[] {
  // D-122: a player in the Archive stops (its frame is dropped). The kit has no `dying` flag (a delete is immediate),
  // so the archive's own mark, `data.archived`, decides
  const media = createMediaWidgets({ playerStopped: archivedPlayer, ...(opts.media ?? { lightbox: true }) });
  const data = createDataWidgets(opts.data);
  const cards = cardWidgets.map((d) => (d.type === 'link' ? withLinkTiles(d) : d));
  const containers = (containerItems as unknown as AnyWidgetDef[]).map((d) =>
    d.type === 'calendar' ? withCalendarNotes(d, opts.today) : d,
  );
  const all: AnyWidgetDef[] = [
    ...(noteItems as unknown as AnyWidgetDef[]),
    ...containers,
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
